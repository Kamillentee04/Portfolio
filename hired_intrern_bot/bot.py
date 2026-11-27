"""Telegram-бот для управления стажёрами: меню-кнопки, задачи, дедлайны, сдача, фидбек, анонсы."""
import asyncio
import html
import logging
import os
import sqlite3
from io import BytesIO
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from aiogram import Bot, Dispatcher, F, Router
from aiogram.client.default import DefaultBotProperties
from aiogram.client.session.aiohttp import AiohttpSession
from aiogram.enums import ParseMode
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import (
    BufferedInputFile,
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    Message,
    ReplyKeyboardMarkup,
)
from dotenv import load_dotenv

load_dotenv()
TOKEN = os.environ["BOT_TOKEN"]
ADMIN_IDS = {int(x) for x in os.getenv("ADMIN_IDS", "").split(",") if x.strip()}
try:
    TZ = ZoneInfo(os.getenv("TZ_NAME", "Asia/Almaty"))
except Exception:  # на Windows нет базы часовых поясов, пока не поставлен tzdata
    logging.warning("Не найден часовой пояс, использую UTC+5. Установите: pip install tzdata")
    TZ = timezone(timedelta(hours=int(os.getenv("TZ_FALLBACK_HOURS", "5"))))
DB_PATH = os.getenv("DB_PATH", "internbot.db")
DIGEST_HOUR = int(os.getenv("DIGEST_HOUR", "9"))  # во сколько присылать утренний дайджест менеджерам
PROXY = os.getenv("PROXY_URL")  # необязательно, например socks5://127.0.0.1:1080

router = Router()
e = html.escape

STATUS = {
    "assigned": "🆕 Назначена",
    "submitted": "📤 На проверке",
    "accepted": "✅ Принята",
    "rework": "🔁 На доработку",
}

# ---------------------------------------------------------------- меню

INTERN_MENU = [["📋 Мои задачи", "📈 Мой прогресс"], ["ℹ️ Помощь"]]
MANAGER_MENU = [
    ["📥 На проверке", "📊 Сводка", "🌅 Дайджест"],
    ["➕ Новая задача", "📋 Все задачи"],
    ["👥 Стажёры", "➕ Добавить стажёра"],
    ["📢 Анонс", "📤 Экспорт", "ℹ️ Помощь"],
]


def menu_kb(role):
    rows = MANAGER_MENU if role == "manager" else INTERN_MENU
    return ReplyKeyboardMarkup(
        keyboard=[[KeyboardButton(text=t) for t in r] for r in rows], resize_keyboard=True
    )


def ikb(rows):
    return InlineKeyboardMarkup(
        inline_keyboard=[[InlineKeyboardButton(text=t, callback_data=d) for t, d in r] for r in rows]
    )


# ---------------------------------------------------------------- БД


def _conn():
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


def run(sql, args=()):
    with _conn() as c:
        return c.execute(sql, args).lastrowid


def fetch(sql, args=()):
    with _conn() as c:
        return c.execute(sql, args).fetchall()


def fetch1(sql, args=()):
    rows = fetch(sql, args)
    return rows[0] if rows else None


def get_meta(key):
    r = fetch1("SELECT value FROM meta WHERE key=?", (key,))
    return r["value"] if r else None


def set_meta(key, value):
    run("INSERT INTO meta(key, value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))


def init_db():
    with _conn() as c:
        c.executescript(
            """
            CREATE TABLE IF NOT EXISTS users(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tg_id INTEGER UNIQUE,
                username TEXT,
                full_name TEXT DEFAULT '',
                role TEXT DEFAULT 'intern',      -- intern | manager
                track TEXT DEFAULT '',           -- направление: backend, design...
                active INTEGER DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS tasks(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT, description TEXT DEFAULT '',
                deadline TEXT, created_by INTEGER
            );
            CREATE TABLE IF NOT EXISTS assignments(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_id INTEGER, user_id INTEGER,
                status TEXT DEFAULT 'assigned',
                sub_text TEXT DEFAULT '', sub_file TEXT DEFAULT '',
                submitted_at TEXT, feedback TEXT DEFAULT '',
                r24 INTEGER DEFAULT 0, r3 INTEGER DEFAULT 0, overdue INTEGER DEFAULT 0,
                grade INTEGER,
                UNIQUE(task_id, user_id)
            );
            CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY, value TEXT);
            """
        )
        cols = [r["name"] for r in c.execute("PRAGMA table_info(assignments)")]
        if "grade" not in cols:  # миграция старой базы
            c.execute("ALTER TABLE assignments ADD COLUMN grade INTEGER")


# ---------------------------------------------------------------- утилиты


def now():
    return datetime.now(timezone.utc)


def parse_dt(s):
    d = datetime.strptime(s.strip(), "%d.%m.%Y %H:%M").replace(tzinfo=TZ)
    return d.astimezone(timezone.utc).isoformat()


def fmt(iso):
    return datetime.fromisoformat(iso).astimezone(TZ).strftime("%d.%m.%Y %H:%M")


def find_user(ref):
    ref = ref.strip().lstrip("@")
    if ref.isdigit():
        return fetch1("SELECT * FROM users WHERE tg_id=?", (int(ref),))
    return fetch1("SELECT * FROM users WHERE lower(username)=?", (ref.lower(),))


def name(u):
    n = u["full_name"] or ""
    un = f"@{u['username']}" if u["username"] else ""
    return e((f"{n} {un}").strip() or str(u["tg_id"]))


def get_me(tg_id):
    return fetch1("SELECT * FROM users WHERE tg_id=? AND active=1", (tg_id,))


def managers():
    return fetch("SELECT * FROM users WHERE role='manager' AND active=1 AND tg_id IS NOT NULL")


def tracks():
    rows = fetch(
        "SELECT DISTINCT track FROM users WHERE role='intern' AND active=1 AND track!='' ORDER BY track"
    )
    return [r["track"] for r in rows]


def resolve_targets(spec):
    spec = spec.strip()
    low = spec.lower()
    if low == "all":
        return fetch("SELECT * FROM users WHERE role='intern' AND active=1")
    if low.startswith("track:"):
        return fetch(
            "SELECT * FROM users WHERE role='intern' AND active=1 AND lower(track)=?",
            (low[6:].strip(),),
        )
    res = []
    for part in spec.replace(",", " ").split():
        u = find_user(part)
        if u and u["role"] == "intern" and u["active"]:
            res.append(u)
    return res


async def notify(bot: Bot, user, text, markup=None):
    if not user["tg_id"]:
        return False
    try:
        await bot.send_message(user["tg_id"], text, reply_markup=markup)
        return True
    except Exception as ex:  # пользователь заблокировал бота и т.п.
        logging.warning("notify %s failed: %s", user["tg_id"], ex)
        return False


async def need_manager(msg: Message):
    me = get_me(msg.from_user.id)
    if not me or me["role"] != "manager":
        await msg.answer("⛔ Команда только для менеджеров.")
        return None
    return me


async def cb_manager(cb: CallbackQuery):
    me = get_me(cb.from_user.id)
    if not me or me["role"] != "manager":
        await cb.answer("Только для менеджеров", show_alert=True)
        return None
    return me


async def send_long(msg: Message, parts, sep="\n\n"):
    chunk = ""
    for p in parts:
        if len(chunk) + len(p) > 3500:
            await msg.answer(chunk)
            chunk = ""
        chunk += (sep if chunk else "") + p
    if chunk:
        await msg.answer(chunk)


def task_card(a):
    t = fetch1("SELECT * FROM tasks WHERE id=?", (a["task_id"],))
    text = (
        f"<b>Задача #{a['id']}: {e(t['title'])}</b>\n"
        f"Дедлайн: {fmt(t['deadline'])}\n"
        f"Статус: {STATUS[a['status']]}\n"
    )
    if t["description"]:
        text += f"\n{e(t['description'])}\n"
    if a["grade"]:
        text += f"⭐ Оценка: {a['grade']}/5\n"
    if a["feedback"]:
        text += f"\n💬 <b>Фидбек:</b> {e(a['feedback'])}"
    return text


# ---------------------------------------------------------------- состояния диалогов


class Submit(StatesGroup):
    content = State()


class Review(StatesGroup):
    feedback = State()


class AddIntern(StatesGroup):
    ref = State()
    track = State()


class NewTask(StatesGroup):
    title = State()
    desc = State()
    deadline = State()


class Announce(StatesGroup):
    text = State()


class Pick(StatesGroup):
    users = State()


class SetTrack(StatesGroup):
    value = State()


# ---------------------------------------------------------------- /start, /help, /cancel


@router.message(CommandStart())
async def start(msg: Message, state: FSMContext):
    await state.clear()
    u = msg.from_user
    me = fetch1("SELECT * FROM users WHERE tg_id=?", (u.id,))
    if not me and u.username:
        pending = fetch1(
            "SELECT * FROM users WHERE tg_id IS NULL AND lower(username)=?", (u.username.lower(),)
        )
        if pending:
            run("UPDATE users SET tg_id=?, full_name=? WHERE id=?", (u.id, u.full_name, pending["id"]))
            me = get_me(u.id)
    if not me and u.id in ADMIN_IDS:
        run(
            "INSERT INTO users(tg_id, username, full_name, role) VALUES(?,?,?, 'manager')",
            (u.id, u.username, u.full_name),
        )
        me = get_me(u.id)
    if not me or not me["active"]:
        return await msg.answer("Вас нет в списке стажёров. Попросите менеджера добавить ваш @username.")
    run("UPDATE users SET username=?, full_name=? WHERE id=?", (u.username, u.full_name, me["id"]))
    await msg.answer(
        f"Привет, {e(u.full_name)}! Ваша роль: <b>{me['role']}</b>.\nПользуйтесь кнопками меню внизу 👇",
        reply_markup=menu_kb(me["role"]),
    )


@router.message(Command("help"))
async def help_cmd(msg: Message):
    me = get_me(msg.from_user.id)
    if not me:
        return await msg.answer("Сначала /start")
    if me["role"] != "manager":
        return await msg.answer(
            "Нажмите «📋 Мои задачи», откройте задачу и нажмите «📤 Сдать».\n"
            "«📈 Мой прогресс» — ваша статистика и оценки.\n"
            "Бот сам напомнит о дедлайнах и пришлёт фидбек.",
            reply_markup=menu_kb("intern"),
        )
    await msg.answer(
        "<b>Меню менеджера</b>\n"
        "📥 На проверке — сданные работы: принять (с оценкой 1–5) или вернуть с фидбеком\n"
        "📊 Сводка — прогресс всех стажёров\n"
        "➕ Новая задача — пошаговое создание\n"
        "📋 Все задачи — управление задачами и исполнителями\n"
        "👥 Стажёры — карточки: роль, направление, удаление\n"
        "➕ Добавить стажёра — по @username или ID\n"
        "📢 Анонс — сообщение всем или направлению\n"
        "🌅 Дайджест — что на проверке, просрочено и горит (то же приходит сам утром)\n"
        "📤 Экспорт — Excel-файл со стажёрами, задачами и оценками\n\n"
        "Любой диалог можно прервать командой /cancel или любой кнопкой меню.\n\n"
        "<b>Быстрые команды (необязательно)</b>\n"
        "/add_intern @user [направление]\n"
        "/remove_intern @user\n"
        "/set_track @user направление\n"
        "/promote @user, /demote @user\n"
        "/task_add кому | дд.мм.гггг чч:мм | название | описание\n"
        "/task_assign id кому, /task_unassign id @user, /task_del id\n"
        "/summary [@user], /announce [track:x] текст",
        reply_markup=menu_kb("manager"),
    )


@router.message(Command("cancel"))
async def cancel(msg: Message, state: FSMContext):
    await state.clear()
    await msg.answer("Отменено.")


# ---------------------------------------------------------------- кнопки меню (работают в любом состоянии)

MENU_ACTIONS = {}


@router.message(F.func(lambda m: bool(m.text) and m.text in MENU_ACTIONS))
async def menu_dispatch(msg: Message, state: FSMContext):
    await state.clear()
    await MENU_ACTIONS[msg.text](msg, state)


# ---------------------------------------------------------------- стажёры


def create_intern(ref, track=""):
    u = find_user(ref)
    if u:
        run("UPDATE users SET active=1, role='intern', track=COALESCE(NULLIF(?, ''), track) WHERE id=?", (track, u["id"]))
    elif ref.lstrip("@").isdigit():
        run("INSERT INTO users(tg_id, track) VALUES(?,?)", (int(ref.lstrip("@")), track))
    else:
        run("INSERT INTO users(username, track) VALUES(?,?)", (ref.lstrip("@"), track))


ADDED_TEXT = "✅ {ref} добавлен. Пусть стажёр напишет боту /start, чтобы получать задачи и напоминания."


@router.message(Command("add_intern"))
async def add_intern_cmd(msg: Message, command: CommandObject):
    if not await need_manager(msg):
        return
    parts = (command.args or "").split(maxsplit=1)
    if not parts:
        return await msg.answer("Формат: /add_intern @username [направление]\nИли нажмите «➕ Добавить стажёра».")
    create_intern(parts[0], parts[1] if len(parts) > 1 else "")
    await msg.answer(ADDED_TEXT.format(ref=e(parts[0])))


async def start_add_intern(msg: Message, state: FSMContext):
    if not await need_manager(msg):
        return
    await state.set_state(AddIntern.ref)
    await msg.answer("Введите @username стажёра (или его Telegram ID):")


@router.message(AddIntern.ref, F.text)
async def ai_ref(msg: Message, state: FSMContext):
    await state.update_data(ref=msg.text.strip())
    await state.set_state(AddIntern.track)
    tr = ", ".join(tracks())
    hint = f"\nУже есть: {e(tr)}" if tr else ""
    await msg.answer(f"Введите направление (например, backend, design) или «-», если без направления.{hint}")


@router.message(AddIntern.track, F.text)
async def ai_track(msg: Message, state: FSMContext):
    ref = (await state.get_data())["ref"]
    track = "" if msg.text.strip() == "-" else msg.text.strip()
    create_intern(ref, track)
    await state.clear()
    await msg.answer(ADDED_TEXT.format(ref=e(ref)))


@router.message(Command("remove_intern"))
async def remove_intern_cmd(msg: Message, command: CommandObject):
    if not await need_manager(msg):
        return
    u = find_user(command.args or "")
    if not u:
        return await msg.answer("Пользователь не найден.")
    run("UPDATE users SET active=0 WHERE id=?", (u["id"],))
    await msg.answer(f"🗑 {name(u)} удалён (история задач сохранена).")


@router.message(Command("set_track"))
async def set_track_cmd(msg: Message, command: CommandObject):
    if not await need_manager(msg):
        return
    parts = (command.args or "").split(maxsplit=1)
    u = find_user(parts[0]) if parts else None
    if not u or len(parts) < 2:
        return await msg.answer("Формат: /set_track @user направление")
    run("UPDATE users SET track=? WHERE id=?", (parts[1], u["id"]))
    await msg.answer(f"Направление {name(u)} → <b>{e(parts[1])}</b>")


async def _set_role(msg, command, role):
    if not await need_manager(msg):
        return
    u = find_user(command.args or "")
    if not u:
        return await msg.answer("Пользователь не найден.")
    run("UPDATE users SET role=? WHERE id=?", (role, u["id"]))
    await msg.answer(f"Роль {name(u)} → <b>{role}</b>")
    await notify(msg.bot, u, f"Ваша роль изменена: <b>{role}</b>", menu_kb(role))


@router.message(Command("promote"))
async def promote(msg: Message, command: CommandObject):
    await _set_role(msg, command, "manager")


@router.message(Command("demote"))
async def demote(msg: Message, command: CommandObject):
    await _set_role(msg, command, "intern")


@router.message(Command("interns"))
async def interns(msg: Message, state: FSMContext = None):
    if not await need_manager(msg):
        return
    rows = fetch("SELECT * FROM users WHERE active=1 ORDER BY role, track")
    if not rows:
        return await msg.answer("Пока никого нет.")
    kb = []
    for u in rows:
        label = f"{'👔' if u['role'] == 'manager' else '🎓'} {u['full_name'] or u['username'] or u['tg_id']}"
        label += f" · {u['track']}" if u["track"] else ""
        label += "" if u["tg_id"] else " ⏳"
        kb.append([(label, f"u:{u['id']}")])
    await msg.answer("Нажмите на человека, чтобы открыть карточку. ⏳ — ещё не нажал /start.", reply_markup=ikb(kb))


@router.callback_query(F.data.startswith("u:"))
async def intern_card(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    u = fetch1("SELECT * FROM users WHERE id=?", (cb.data[2:],))
    if not u:
        return await cb.answer("Не найден", show_alert=True)
    text = (
        f"<b>{name(u)}</b>\n"
        f"Роль: {u['role']}\nНаправление: {e(u['track'] or '—')}\n"
        + ("" if u["tg_id"] else "⏳ Ещё не нажал /start")
    )
    toggle = ("⬇️ Сделать стажёром", "ur:") if u["role"] == "manager" else ("⬆️ Сделать менеджером", "ur:")
    kb = ikb(
        [
            [("📊 Сводка", f"us:{u['id']}"), ("🎯 Направление", f"ut:{u['id']}")],
            [(toggle[0], f"{toggle[1]}{u['id']}"), ("🗑 Удалить", f"ud:{u['id']}")],
        ]
    )
    await cb.message.answer(text, reply_markup=kb)
    await cb.answer()


def intern_summary_text(u):
    rows = fetch(
        "SELECT a.* FROM assignments a JOIN tasks t ON t.id=a.task_id WHERE a.user_id=? ORDER BY t.deadline",
        (u["id"],),
    )
    st = intern_stats(u)
    head = f"<b>{name(u)}</b> ({e(u['track'] or '—')})"
    if st["avg"] is not None:
        head += f"\n⭐ Средняя оценка: {st['avg']:.1f} · вовремя {st['ontime']}/{st['done']}"
    return [head] + [task_card(a) for a in rows] if rows else [head + "\n\nЗадач нет."]


@router.callback_query(F.data.startswith("us:"))
async def intern_summary_cb(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    u = fetch1("SELECT * FROM users WHERE id=?", (cb.data[3:],))
    if u:
        await send_long(cb.message, intern_summary_text(u))
    await cb.answer()


@router.callback_query(F.data.startswith("ut:"))
async def track_start(cb: CallbackQuery, state: FSMContext):
    if not await cb_manager(cb):
        return
    await state.set_state(SetTrack.value)
    await state.update_data(uid=int(cb.data[3:]))
    await cb.message.answer("Введите новое направление (или «-», чтобы очистить):")
    await cb.answer()


@router.message(SetTrack.value, F.text)
async def track_set(msg: Message, state: FSMContext):
    uid = (await state.get_data())["uid"]
    val = "" if msg.text.strip() == "-" else msg.text.strip()
    run("UPDATE users SET track=? WHERE id=?", (val, uid))
    await state.clear()
    await msg.answer(f"Направление обновлено: <b>{e(val or '—')}</b>")


@router.callback_query(F.data.startswith("ur:"))
async def role_toggle(cb: CallbackQuery):
    me = await cb_manager(cb)
    if not me:
        return
    u = fetch1("SELECT * FROM users WHERE id=?", (cb.data[3:],))
    if not u:
        return await cb.answer("Не найден", show_alert=True)
    if u["id"] == me["id"]:
        return await cb.answer("Нельзя менять роль самому себе", show_alert=True)
    new = "intern" if u["role"] == "manager" else "manager"
    run("UPDATE users SET role=? WHERE id=?", (new, u["id"]))
    await cb.message.answer(f"Роль {name(u)} → <b>{new}</b>")
    await notify(cb.bot, u, f"Ваша роль изменена: <b>{new}</b>", menu_kb(new))
    await cb.answer()


@router.callback_query(F.data.startswith("ud:"))
async def intern_delete_ask(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    kb = ikb([[("Да, удалить", f"udc:{cb.data[3:]}"), ("Отмена", "cx")]])
    await cb.message.answer("Точно удалить этого пользователя? История задач сохранится.", reply_markup=kb)
    await cb.answer()


@router.callback_query(F.data.startswith("udc:"))
async def intern_delete(cb: CallbackQuery):
    me = await cb_manager(cb)
    if not me:
        return
    u = fetch1("SELECT * FROM users WHERE id=?", (cb.data[4:],))
    if not u:
        return await cb.answer("Не найден", show_alert=True)
    if u["id"] == me["id"]:
        return await cb.answer("Себя удалить нельзя", show_alert=True)
    run("UPDATE users SET active=0 WHERE id=?", (u["id"],))
    await cb.message.edit_text(f"🗑 {name(u)} удалён.")
    await cb.answer()


@router.callback_query(F.data == "cx")
async def close_msg(cb: CallbackQuery):
    await cb.message.delete()
    await cb.answer()


# ---------------------------------------------------------------- выбор аудитории (для задач, анонсов, исполнителей)


def aud_kb(purpose):
    kb = [[("👥 Всем стажёрам", f"aud:{purpose}:all")]]
    for i, t in enumerate(tracks()):
        kb.append([(f"🎯 {t}", f"aud:{purpose}:t{i}")])
    kb.append([("✍️ Указать @username", f"aud:{purpose}:users")])
    return ikb(kb)


async def _assign(bot: Bot, task, users):
    added = 0
    for u in users:
        if fetch1("SELECT 1 FROM assignments WHERE task_id=? AND user_id=?", (task["id"], u["id"])):
            continue
        aid = run("INSERT INTO assignments(task_id, user_id) VALUES(?,?)", (task["id"], u["id"]))
        added += 1
        await notify(
            bot,
            u,
            f"📌 Новая задача: <b>{e(task['title'])}</b>\nДедлайн: {fmt(task['deadline'])}",
            ikb([[("Открыть", f"t:{aid}")]]),
        )
    return added


async def after_audience(message: Message, state: FSMContext, bot: Bot, purpose, spec):
    users = resolve_targets(spec)
    if not users:
        return await message.answer("Не нашёл подходящих стажёров. Попробуйте ещё раз или /cancel.")
    if purpose == "task":
        await state.update_data(spec=spec)
        await state.set_state(NewTask.title)
        await message.answer(f"Получателей: {len(users)}.\nВведите <b>название</b> задачи:")
    elif purpose == "ann":
        await state.update_data(spec=spec)
        await state.set_state(Announce.text)
        await message.answer(f"Получателей: {len(users)}.\nВведите <b>текст анонса</b>:")
    elif purpose.startswith("as"):
        task = fetch1("SELECT * FROM tasks WHERE id=?", (int(purpose[2:]),))
        await state.clear()
        if not task:
            return await message.answer("Задача не найдена.")
        n = await _assign(bot, task, users)
        await message.answer(f"Добавлено исполнителей: {n}")


@router.callback_query(F.data.startswith("aud:"))
async def aud_pick(cb: CallbackQuery, state: FSMContext, bot: Bot):
    if not await cb_manager(cb):
        return
    _, purpose, kind = cb.data.split(":")
    if kind == "users":
        await state.set_state(Pick.users)
        await state.update_data(purpose=purpose)
        await cb.message.answer("Напишите @username через пробел (или Telegram ID):")
    else:
        if kind == "all":
            spec = "all"
        else:
            try:
                spec = f"track:{tracks()[int(kind[1:])]}"
            except IndexError:
                await cb.answer("Список направлений изменился, откройте заново", show_alert=True)
                return
        await after_audience(cb.message, state, bot, purpose, spec)
    await cb.answer()


@router.message(Pick.users, F.text)
async def pick_users(msg: Message, state: FSMContext, bot: Bot):
    purpose = (await state.get_data())["purpose"]
    await after_audience(msg, state, bot, purpose, msg.text)


# ---------------------------------------------------------------- создание задачи


async def start_new_task(msg: Message, state: FSMContext):
    if not await need_manager(msg):
        return
    await msg.answer("Кому назначить задачу?", reply_markup=aud_kb("task"))


@router.message(NewTask.title, F.text)
async def nt_title(msg: Message, state: FSMContext):
    await state.update_data(title=msg.text.strip())
    await state.set_state(NewTask.desc)
    await msg.answer("Введите <b>описание</b> (или «-», если не нужно):")


@router.message(NewTask.desc, F.text)
async def nt_desc(msg: Message, state: FSMContext):
    await state.update_data(desc="" if msg.text.strip() == "-" else msg.text.strip())
    await state.set_state(NewTask.deadline)
    now_ex = (datetime.now(TZ) + timedelta(days=3)).strftime("%d.%m.%Y 18:00")
    await msg.answer(f"Введите <b>дедлайн</b> в формате дд.мм.гггг чч:мм\nНапример: <code>{now_ex}</code>")


@router.message(NewTask.deadline, F.text)
async def nt_deadline(msg: Message, state: FSMContext, bot: Bot):
    try:
        deadline = parse_dt(msg.text)
    except ValueError:
        return await msg.answer("Не понял дату. Формат: дд.мм.гггг чч:мм (или /cancel)")
    d = await state.get_data()
    me = get_me(msg.from_user.id)
    users = resolve_targets(d["spec"])
    tid = run(
        "INSERT INTO tasks(title, description, deadline, created_by) VALUES(?,?,?,?)",
        (d["title"], d["desc"], deadline, me["id"]),
    )
    n = await _assign(bot, fetch1("SELECT * FROM tasks WHERE id=?", (tid,)), users)
    await state.clear()
    await msg.answer(f"✅ Задача #{tid} «{e(d['title'])}» создана, назначена стажёрам: {n}")


@router.message(Command("task_add"))
async def task_add_cmd(msg: Message, command: CommandObject, bot: Bot):
    me = await need_manager(msg)
    if not me:
        return
    parts = [p.strip() for p in (command.args or "").split("|")]
    if len(parts) < 3:
        return await msg.answer(
            "Проще через кнопку «➕ Новая задача». Или командой:\n"
            "/task_add all | 25.10.2026 18:00 | Название | Описание"
        )
    try:
        deadline = parse_dt(parts[1])
    except ValueError:
        return await msg.answer("Не понял дедлайн. Формат: дд.мм.гггг чч:мм")
    users = resolve_targets(parts[0])
    if not users:
        return await msg.answer("Не нашёл ни одного стажёра по запросу «кому».")
    tid = run(
        "INSERT INTO tasks(title, description, deadline, created_by) VALUES(?,?,?,?)",
        (parts[2], parts[3] if len(parts) > 3 else "", deadline, me["id"]),
    )
    n = await _assign(bot, fetch1("SELECT * FROM tasks WHERE id=?", (tid,)), users)
    await msg.answer(f"✅ Задача #{tid} создана, назначена стажёрам: {n}")


@router.message(Command("task_assign"))
async def task_assign_cmd(msg: Message, command: CommandObject, bot: Bot):
    if not await need_manager(msg):
        return
    parts = (command.args or "").split(maxsplit=1)
    task = fetch1("SELECT * FROM tasks WHERE id=?", (parts[0],)) if parts and parts[0].isdigit() else None
    if not task or len(parts) < 2:
        return await msg.answer("Формат: /task_assign id кому")
    n = await _assign(bot, task, resolve_targets(parts[1]))
    await msg.answer(f"Добавлено исполнителей: {n}")


@router.message(Command("task_unassign"))
async def task_unassign_cmd(msg: Message, command: CommandObject, bot: Bot):
    if not await need_manager(msg):
        return
    parts = (command.args or "").split()
    u = find_user(parts[1]) if len(parts) > 1 else None
    if not parts or not parts[0].isdigit() or not u:
        return await msg.answer("Формат: /task_unassign id @user")
    run("DELETE FROM assignments WHERE task_id=? AND user_id=?", (int(parts[0]), u["id"]))
    await notify(bot, u, f"Задача #{parts[0]} снята с вас менеджером.")
    await msg.answer("Готово.")


@router.message(Command("task_del"))
async def task_del_cmd(msg: Message, command: CommandObject):
    if not await need_manager(msg):
        return
    arg = (command.args or "").strip()
    if not arg.isdigit():
        return await msg.answer("Формат: /task_del id")
    run("DELETE FROM assignments WHERE task_id=?", (int(arg),))
    run("DELETE FROM tasks WHERE id=?", (int(arg),))
    await msg.answer(f"🗑 Задача #{arg} удалена.")


# ---------------------------------------------------------------- все задачи (менеджер)


@router.message(Command("tasks_all"))
async def tasks_all(msg: Message, state: FSMContext = None):
    if not await need_manager(msg):
        return
    rows = fetch("SELECT * FROM tasks ORDER BY deadline")
    if not rows:
        return await msg.answer("Задач нет. Нажмите «➕ Новая задача».")
    kb = [[(f"#{t['id']} {t['title']} · до {fmt(t['deadline'])}", f"mt:{t['id']}")] for t in rows]
    await msg.answer("Выберите задачу:", reply_markup=ikb(kb))


@router.callback_query(F.data.startswith("mt:"))
async def manage_task(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    t = fetch1("SELECT * FROM tasks WHERE id=?", (cb.data[3:],))
    if not t:
        return await cb.answer("Задача удалена", show_alert=True)
    rows = fetch(
        "SELECT a.status, u.full_name, u.username, u.tg_id FROM assignments a JOIN users u ON u.id=a.user_id WHERE a.task_id=?",
        (t["id"],),
    )
    lines = [f"{STATUS[r['status']][:2]} {name(r)}" for r in rows] or ["Исполнителей нет"]
    text = f"<b>#{t['id']} {e(t['title'])}</b>\nДедлайн: {fmt(t['deadline'])}\n"
    if t["description"]:
        text += f"\n{e(t['description'])}\n"
    text += "\n<b>Исполнители:</b>\n" + "\n".join(lines)
    kb = ikb(
        [
            [("➕ Исполнители", f"mp:{t['id']}"), ("➖ Снять", f"mu:{t['id']}")],
            [("🗑 Удалить задачу", f"md:{t['id']}")],
        ]
    )
    await cb.message.answer(text, reply_markup=kb)
    await cb.answer()


@router.callback_query(F.data.startswith("mp:"))
async def task_add_people(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    await cb.message.answer("Кого добавить?", reply_markup=aud_kb(f"as{cb.data[3:]}"))
    await cb.answer()


@router.callback_query(F.data.startswith("mu:"))
async def task_unassign_list(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    rows = fetch(
        "SELECT a.id, u.full_name, u.username FROM assignments a JOIN users u ON u.id=a.user_id WHERE a.task_id=?",
        (cb.data[3:],),
    )
    if not rows:
        return await cb.answer("Исполнителей нет", show_alert=True)
    kb = [[(f"❌ {r['full_name'] or r['username']}", f"mx:{r['id']}")] for r in rows]
    await cb.message.answer("Кого снять с задачи?", reply_markup=ikb(kb))
    await cb.answer()


@router.callback_query(F.data.startswith("mx:"))
async def task_unassign_do(cb: CallbackQuery, bot: Bot):
    if not await cb_manager(cb):
        return
    a = fetch1("SELECT * FROM assignments WHERE id=?", (cb.data[3:],))
    if not a:
        return await cb.answer("Уже снято", show_alert=True)
    u = fetch1("SELECT * FROM users WHERE id=?", (a["user_id"],))
    t = fetch1("SELECT * FROM tasks WHERE id=?", (a["task_id"],))
    run("DELETE FROM assignments WHERE id=?", (a["id"],))
    await notify(bot, u, f"Задача «{e(t['title'])}» снята с вас менеджером.")
    await cb.message.edit_text(f"✅ {name(u)} снят с задачи #{t['id']}")
    await cb.answer()


@router.callback_query(F.data.startswith("md:"))
async def task_delete_ask(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    kb = ikb([[("Да, удалить", f"mdc:{cb.data[3:]}"), ("Отмена", "cx")]])
    await cb.message.answer("Удалить задачу вместе со всеми сдачами и фидбеком?", reply_markup=kb)
    await cb.answer()


@router.callback_query(F.data.startswith("mdc:"))
async def task_delete_do(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    tid = int(cb.data[4:])
    run("DELETE FROM assignments WHERE task_id=?", (tid,))
    run("DELETE FROM tasks WHERE id=?", (tid,))
    await cb.message.edit_text(f"🗑 Задача #{tid} удалена.")
    await cb.answer()


# ---------------------------------------------------------------- задачи стажёра и сдача


@router.message(Command("tasks"))
async def my_tasks(msg: Message, state: FSMContext = None):
    me = get_me(msg.from_user.id)
    if not me:
        return await msg.answer("Сначала /start")
    rows = fetch(
        """SELECT a.*, t.title, t.deadline FROM assignments a JOIN tasks t ON t.id=a.task_id
           WHERE a.user_id=? ORDER BY t.deadline""",
        (me["id"],),
    )
    if not rows:
        return await msg.answer("У вас пока нет задач 🎉")
    kb = [
        [(f"{STATUS[r['status']][:2]} {r['title']} · до {fmt(r['deadline'])}", f"t:{r['id']}")]
        for r in rows
    ]
    await msg.answer("Ваши задачи:", reply_markup=ikb(kb))


@router.callback_query(F.data.startswith("t:"))
async def open_task(cb: CallbackQuery):
    me = get_me(cb.from_user.id)
    a = fetch1("SELECT * FROM assignments WHERE id=?", (cb.data[2:],))
    if not me or not a or a["user_id"] != me["id"]:
        return await cb.answer("Недоступно", show_alert=True)
    kb = ikb([[("📤 Сдать", f"s:{a['id']}")]]) if a["status"] in ("assigned", "rework") else None
    await cb.message.answer(task_card(a), reply_markup=kb)
    await cb.answer()


@router.callback_query(F.data.startswith("s:"))
async def submit_start(cb: CallbackQuery, state: FSMContext):
    me = get_me(cb.from_user.id)
    a = fetch1("SELECT * FROM assignments WHERE id=?", (cb.data[2:],))
    if not me or not a or a["user_id"] != me["id"]:
        return await cb.answer("Недоступно", show_alert=True)
    await state.set_state(Submit.content)
    await state.update_data(aid=a["id"])
    await cb.message.answer("Отправьте решение: ссылку, текст, файл или фото (с подписью). /cancel — отмена.")
    await cb.answer()


@router.message(Submit.content, F.text | F.document | F.photo)
async def submit_done(msg: Message, state: FSMContext, bot: Bot):
    aid = (await state.get_data())["aid"]
    text = msg.text or msg.caption or ""
    file_id = ""
    if msg.document:
        file_id = "d:" + msg.document.file_id
    elif msg.photo:
        file_id = "p:" + msg.photo[-1].file_id
    run(
        "UPDATE assignments SET status='submitted', sub_text=?, sub_file=?, submitted_at=? WHERE id=?",
        (text, file_id, now().isoformat(), aid),
    )
    await state.clear()
    await msg.answer("✅ Задача сдана, ждите проверки.")
    a = fetch1("SELECT * FROM assignments WHERE id=?", (aid,))
    t = fetch1("SELECT * FROM tasks WHERE id=?", (a["task_id"],))
    u = fetch1("SELECT * FROM users WHERE id=?", (a["user_id"],))
    late = " ⚠️ после дедлайна" if now() > datetime.fromisoformat(t["deadline"]) else ""
    for m in managers():
        await notify(bot, m, f"📥 {name(u)} сдал «{e(t['title'])}»{late}", ikb([[("Проверить", f"rv:{aid}")]]))


# ---------------------------------------------------------------- проверка и фидбек


@router.message(Command("review"))
async def review_list(msg: Message, state: FSMContext = None):
    if not await need_manager(msg):
        return
    rows = fetch(
        """SELECT a.id, t.title, u.full_name, u.username FROM assignments a
           JOIN tasks t ON t.id=a.task_id JOIN users u ON u.id=a.user_id
           WHERE a.status='submitted' ORDER BY a.submitted_at"""
    )
    if not rows:
        return await msg.answer("Нет работ на проверке 👌")
    kb = [[(f"{r['full_name'] or r['username']} — {r['title']}", f"rv:{r['id']}")] for r in rows]
    await msg.answer("На проверке:", reply_markup=ikb(kb))


@router.callback_query(F.data.startswith("rv:"))
async def review_open(cb: CallbackQuery):
    if not await cb_manager(cb):
        return
    a = fetch1("SELECT * FROM assignments WHERE id=?", (cb.data[3:],))
    if not a:
        return await cb.answer("Не найдено", show_alert=True)
    u = fetch1("SELECT * FROM users WHERE id=?", (a["user_id"],))
    text = task_card(a) + f"\n\n👤 {name(u)}\n📎 <b>Решение:</b> {e(a['sub_text'] or '—')}"
    if a["sub_file"]:
        kind, fid = a["sub_file"].split(":", 1)
        send = cb.message.answer_document if kind == "d" else cb.message.answer_photo
        await send(fid)
    kb = ikb([[("✅ Принять", f"ok:{a['id']}"), ("🔁 На доработку", f"rw:{a['id']}")]])
    await cb.message.answer(text, reply_markup=kb)
    await cb.answer()


@router.callback_query(F.data.regexp(r"^(ok|rw):"))
async def review_decide(cb: CallbackQuery, state: FSMContext):
    if not await cb_manager(cb):
        return
    kind, aid = cb.data.split(":")
    if kind == "ok":
        kb = ikb([[(str(i), f"gr:{aid}:{i}") for i in range(1, 6)], [("Без оценки", f"gr:{aid}:0")]])
        await cb.message.answer("Поставьте оценку за работу (5 — отлично):", reply_markup=kb)
    else:
        await state.set_state(Review.feedback)
        await state.update_data(aid=int(aid), accept=False, grade=None)
        await cb.message.answer("Напишите, что доработать. /cancel — отмена.")
    await cb.answer()


@router.callback_query(F.data.startswith("gr:"))
async def review_grade(cb: CallbackQuery, state: FSMContext):
    if not await cb_manager(cb):
        return
    _, aid, grade = cb.data.split(":")
    await state.set_state(Review.feedback)
    await state.update_data(aid=int(aid), accept=True, grade=int(grade) or None)
    await cb.message.answer("Напишите фидбек (или «-», чтобы без комментария). /cancel — отмена.")
    await cb.answer()


@router.message(Review.feedback, F.text)
async def review_feedback(msg: Message, state: FSMContext, bot: Bot):
    d = await state.get_data()
    fb = "" if msg.text.strip() == "-" else msg.text.strip()
    status = "accepted" if d["accept"] else "rework"
    run(
        "UPDATE assignments SET status=?, feedback=?, grade=?, r24=0, r3=0, overdue=0 WHERE id=?",
        (status, fb, d.get("grade"), d["aid"]),
    )
    await state.clear()
    a = fetch1("SELECT * FROM assignments WHERE id=?", (d["aid"],))
    u = fetch1("SELECT * FROM users WHERE id=?", (a["user_id"],))
    await notify(bot, u, "🔔 Результат проверки:\n\n" + task_card(a))
    await msg.answer("Отправлено стажёру ✅")


# ---------------------------------------------------------------- сводка


async def do_summary(msg: Message, arg=None):
    if not await need_manager(msg):
        return
    if arg:
        u = find_user(arg)
        if not u:
            return await msg.answer("Стажёр не найден.")
        return await send_long(msg, intern_summary_text(u))

    out = []
    for u in fetch("SELECT * FROM users WHERE role='intern' AND active=1 ORDER BY track"):
        st = intern_stats(u)
        grade = f" · ⭐ {st['avg']:.1f}" if st["avg"] is not None else ""
        out.append(
            f"👤 <b>{name(u)}</b> [{e(u['track'] or '—')}]\n"
            f"   всего {st['total']} · ✅ {st['accepted']} · 📤 {st['submitted']} · "
            f"🆕 {st['assigned']} · 🔁 {st['rework']} · ⏰ просрочено {st['overdue']}{grade}"
        )
    if not out:
        return await msg.answer("Стажёров нет.")
    await send_long(msg, out)
    await msg.answer("Подробности по человеку — в «👥 Стажёры» → «📊 Сводка».")


@router.message(Command("summary"))
async def summary_cmd(msg: Message, command: CommandObject):
    await do_summary(msg, command.args)


# ---------------------------------------------------------------- анонсы


async def start_announce(msg: Message, state: FSMContext):
    if not await need_manager(msg):
        return
    await msg.answer("Кому отправить анонс?", reply_markup=aud_kb("ann"))


@router.message(Announce.text, F.text)
async def announce_send(msg: Message, state: FSMContext, bot: Bot):
    spec = (await state.get_data())["spec"]
    await state.clear()
    users = resolve_targets(spec)
    sent = 0
    for u in users:
        if await notify(bot, u, f"📢 <b>Анонс</b>\n\n{e(msg.text)}"):
            sent += 1
    await msg.answer(f"Отправлено: {sent}/{len(users)}")


@router.message(Command("announce"))
async def announce_cmd(msg: Message, command: CommandObject, bot: Bot):
    if not await need_manager(msg):
        return
    args = (command.args or "").strip()
    if not args:
        return await msg.answer("Нажмите «📢 Анонс» или: /announce [track:backend] текст")
    spec, text = "all", args
    if args.lower().startswith("track:"):
        first, _, text = args.partition(" ")
        spec = first
    users = resolve_targets(spec)
    sent = 0
    for u in users:
        if await notify(bot, u, f"📢 <b>Анонс</b>\n\n{e(text)}"):
            sent += 1
    await msg.answer(f"Отправлено: {sent}/{len(users)}")


# ---------------------------------------------------------------- статистика, дайджест, экспорт, прогресс


def intern_stats(u):
    rows = fetch(
        "SELECT a.status, a.submitted_at, a.grade, t.deadline FROM assignments a "
        "JOIN tasks t ON t.id=a.task_id WHERE a.user_id=?",
        (u["id"],),
    )
    st = {k: 0 for k in STATUS}
    overdue = ontime = done = 0
    grades = []
    for r in rows:
        st[r["status"]] += 1
        dl = datetime.fromisoformat(r["deadline"])
        if r["status"] in ("assigned", "rework") and dl < now():
            overdue += 1
        if r["status"] in ("submitted", "accepted") and r["submitted_at"]:
            done += 1
            if datetime.fromisoformat(r["submitted_at"]) <= dl:
                ontime += 1
        if r["grade"]:
            grades.append(r["grade"])
    st.update(
        total=len(rows),
        overdue=overdue,
        ontime=ontime,
        done=done,
        avg=(sum(grades) / len(grades)) if grades else None,
    )
    return st


async def my_progress(msg: Message):
    me = get_me(msg.from_user.id)
    if not me:
        return await msg.answer("Сначала /start")
    st = intern_stats(me)
    if not st["total"]:
        return await msg.answer("У вас пока нет задач 🎉")
    lines = [
        "📈 <b>Ваш прогресс</b>",
        f"Всего задач: {st['total']}",
        f"✅ Принято: {st['accepted']}",
        f"📤 На проверке: {st['submitted']}",
        f"🆕 В работе: {st['assigned']}",
        f"🔁 На доработке: {st['rework']}",
        f"⏰ Просрочено: {st['overdue']}",
    ]
    if st["done"]:
        lines.append(f"Сдано вовремя: {st['ontime']} из {st['done']}")
    if st["avg"] is not None:
        lines.append(f"⭐ Средняя оценка: {st['avg']:.1f}")
    active = fetch(
        """SELECT t.title, t.deadline FROM assignments a JOIN tasks t ON t.id=a.task_id
           WHERE a.user_id=? AND a.status IN ('assigned','rework') ORDER BY t.deadline LIMIT 3""",
        (me["id"],),
    )
    if active:
        lines.append("\n<b>Ближайшие дедлайны:</b>")
        lines += [f"• {e(r['title'])} — до {fmt(r['deadline'])}" for r in active]
    await msg.answer("\n".join(lines))


def build_digest():
    n = now()
    review = fetch(
        """SELECT t.title, u.full_name, u.username, u.tg_id FROM assignments a
           JOIN tasks t ON t.id=a.task_id JOIN users u ON u.id=a.user_id
           WHERE a.status='submitted' AND u.active=1 ORDER BY a.submitted_at"""
    )
    active = fetch(
        """SELECT t.title, t.deadline, u.full_name, u.username, u.tg_id FROM assignments a
           JOIN tasks t ON t.id=a.task_id JOIN users u ON u.id=a.user_id
           WHERE a.status IN ('assigned','rework') AND u.active=1 ORDER BY t.deadline"""
    )
    overdue = [r for r in active if datetime.fromisoformat(r["deadline"]) < n]
    soon = [r for r in active if n <= datetime.fromisoformat(r["deadline"]) <= n + timedelta(hours=48)]

    def section(title, items, line):
        if not items:
            return ""
        out = [f"\n<b>{title} ({len(items)})</b>"] + [line(r) for r in items[:15]]
        if len(items) > 15:
            out.append(f"…и ещё {len(items) - 15}")
        return "\n".join(out)

    text = f"🌅 <b>Дайджест на {datetime.now(TZ).strftime('%d.%m.%Y')}</b>"
    body = (
        section("📥 Ждут проверки", review, lambda r: f"• {name(r)} — {e(r['title'])}")
        + section("⏰ Просрочено", overdue, lambda r: f"• {name(r)} — {e(r['title'])} (был до {fmt(r['deadline'])})")
        + section("🔥 Дедлайн в ближайшие 48 часов", soon, lambda r: f"• {name(r)} — {e(r['title'])} (до {fmt(r['deadline'])})")
    )
    return text + (body or "\n\nВсё спокойно, ничего не горит 👌")


async def do_digest(msg: Message):
    if not await need_manager(msg):
        return
    await msg.answer(build_digest())


def _safe(v):
    """Защита от формул в Excel: текст стажёров не должен начинаться с = + - @."""
    if isinstance(v, str) and v[:1] in ("=", "+", "-", "@"):
        return "'" + v
    return v


def build_xlsx():
    from openpyxl import Workbook
    from openpyxl.styles import Font

    def finish(ws):
        for col in ws.columns:
            w = max((len(str(c.value)) if c.value is not None else 0) for c in col)
            ws.column_dimensions[col[0].column_letter].width = min(60, max(10, w + 2))
        for c in ws[1]:
            c.font = Font(bold=True)
        ws.freeze_panes = "A2"

    wb = Workbook()
    ws = wb.active
    ws.title = "Стажёры"
    ws.append(
        ["Имя", "Username", "Направление", "Всего", "Принято", "На проверке", "В работе",
         "На доработке", "Просрочено", "Сдано всего", "Сдано вовремя", "Средняя оценка"]
    )
    for u in fetch("SELECT * FROM users WHERE role='intern' AND active=1 ORDER BY track, full_name"):
        st = intern_stats(u)
        ws.append(
            [_safe(u["full_name"] or ""), _safe(u["username"] or ""), _safe(u["track"] or ""),
             st["total"], st["accepted"], st["submitted"], st["assigned"], st["rework"],
             st["overdue"], st["done"], st["ontime"], round(st["avg"], 2) if st["avg"] is not None else ""]
        )
    finish(ws)

    ws2 = wb.create_sheet("Задачи")
    ws2.append(
        ["Задача", "Дедлайн", "Стажёр", "Username", "Направление", "Статус", "Сдано",
         "С опозданием", "Оценка", "Фидбек", "Решение"]
    )
    rows = fetch(
        """SELECT t.title, t.deadline, u.full_name, u.username, u.track, a.status,
                  a.submitted_at, a.grade, a.feedback, a.sub_text
           FROM assignments a JOIN tasks t ON t.id=a.task_id JOIN users u ON u.id=a.user_id
           ORDER BY t.deadline, u.full_name"""
    )
    for r in rows:
        late = ""
        if r["submitted_at"]:
            late = "Да" if datetime.fromisoformat(r["submitted_at"]) > datetime.fromisoformat(r["deadline"]) else "Нет"
        ws2.append(
            [_safe(r["title"]), fmt(r["deadline"]), _safe(r["full_name"] or ""), _safe(r["username"] or ""),
             _safe(r["track"] or ""), STATUS[r["status"]].split(" ", 1)[1],
             fmt(r["submitted_at"]) if r["submitted_at"] else "", late, r["grade"] or "",
             _safe(r["feedback"] or ""), _safe(r["sub_text"] or "")]
        )
    finish(ws2)

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()


async def do_export(msg: Message):
    if not await need_manager(msg):
        return
    try:
        data = build_xlsx()
    except ImportError:
        return await msg.answer("Не установлен openpyxl. Выполните в терминале: pip install openpyxl")
    fname = f"interns_{datetime.now(TZ).strftime('%Y-%m-%d')}.xlsx"
    await msg.answer_document(BufferedInputFile(data, filename=fname), caption="📤 Стажёры, задачи, оценки")


@router.message(Command("digest"))
async def digest_cmd(msg: Message):
    await do_digest(msg)


@router.message(Command("export"))
async def export_cmd(msg: Message):
    await do_export(msg)


# ---------------------------------------------------------------- привязка кнопок меню к действиям

MENU_ACTIONS.update(
    {
        "📋 Мои задачи": lambda m, s: my_tasks(m),
        "ℹ️ Помощь": lambda m, s: help_cmd(m),
        "📥 На проверке": lambda m, s: review_list(m),
        "📊 Сводка": lambda m, s: do_summary(m),
        "➕ Новая задача": start_new_task,
        "📋 Все задачи": lambda m, s: tasks_all(m),
        "👥 Стажёры": lambda m, s: interns(m),
        "➕ Добавить стажёра": start_add_intern,
        "📢 Анонс": start_announce,
        "📈 Мой прогресс": lambda m, s: my_progress(m),
        "🌅 Дайджест": lambda m, s: do_digest(m),
        "📤 Экспорт": lambda m, s: do_export(m),
    }
)

# ---------------------------------------------------------------- напоминания о дедлайнах


async def reminder_loop(bot: Bot):
    while True:
        try:
            local = datetime.now(TZ)
            today = local.date().isoformat()
            if local.hour >= DIGEST_HOUR and get_meta("last_digest") != today:
                set_meta("last_digest", today)  # отметка до отправки, чтобы не продублировать
                text = build_digest()
                for m in managers():
                    await notify(bot, m, text)
            rows = fetch(
                """SELECT a.*, t.title, t.deadline, u.tg_id, u.full_name, u.username
                   FROM assignments a JOIN tasks t ON t.id=a.task_id JOIN users u ON u.id=a.user_id
                   WHERE a.status IN ('assigned','rework') AND u.active=1"""
            )
            for r in rows:
                left = datetime.fromisoformat(r["deadline"]) - now()
                user = {"tg_id": r["tg_id"]}
                title = e(r["title"])
                if left <= timedelta(0) and not r["overdue"]:
                    run("UPDATE assignments SET overdue=1 WHERE id=?", (r["id"],))
                    await notify(bot, user, f"⏰ Дедлайн по «{title}» прошёл! Сдайте как можно скорее: «📋 Мои задачи»")
                    for m in managers():
                        await notify(bot, m, f"⏰ Просрочка: {name(r)} — «{title}»")
                elif timedelta(0) < left <= timedelta(hours=3) and not r["r3"]:
                    run("UPDATE assignments SET r3=1, r24=1 WHERE id=?", (r["id"],))
                    await notify(bot, user, f"🔥 Меньше 3 часов до дедлайна по «{title}» ({fmt(r['deadline'])})")
                elif timedelta(hours=3) < left <= timedelta(hours=24) and not r["r24"]:
                    run("UPDATE assignments SET r24=1 WHERE id=?", (r["id"],))
                    await notify(bot, user, f"⏳ Завтра дедлайн по «{title}» ({fmt(r['deadline'])})")
        except Exception:
            logging.exception("reminder loop")
        await asyncio.sleep(300)


# ---------------------------------------------------------------- запуск


async def main():
    logging.basicConfig(level=logging.INFO)
    init_db()
    session = AiohttpSession(proxy=PROXY) if PROXY else AiohttpSession()
    bot = Bot(TOKEN, session=session, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    dp = Dispatcher()
    dp.include_router(router)
    asyncio.create_task(reminder_loop(bot))
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())