import { useEffect, useRef, useState } from 'react'
import { useLang } from '../i18n/LanguageContext.jsx'
import './aquarium.css'

const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace'

/* Зеркалим спрайт: разворачиваем строки и меняем парные символы */
const SWAP = {
  '<': '>', '>': '<', '(': ')', ')': '(', '/': '\\', '\\': '/',
  '[': ']', ']': '[', '`': "'", "'": '`', ',': '.', '.': ',',
}

function mirror(rows) {
  const w = Math.max(...rows.map((r) => r.length))
  return rows.map((r) => [...r.padEnd(w)].reverse().map((c) => SWAP[c] || c).join(''))
}

/* Спрайты нарисованы мордой вправо; n — сколько рыбок этого вида */
const SPECIES = [
  { rows: ['><>'], speed: 9, n: 4 },
  { rows: ['><(((o>'], speed: 7, n: 3 },
  { rows: ['   ,-~~-.  ', '><(   o  )>', "   `-~~-'  "], speed: 4.5, n: 2 },
]

const COLORS = ['#B6E600', '#5BE9B1', '#8EF5FF', '#E27BFF', '#FFFFFF', '#FFE27A']
const BUBBLES = [{ ch: '.', vy: 2.4 }, { ch: 'o', vy: 3.3 }, { ch: 'O', vy: 4.1 }]
const SAND = ".:'`,.;:"

const rnd = Math.random

function addBubble(S, x, y) {
  const b = BUBBLES[Math.floor(rnd() * BUBBLES.length)]
  S.bubbles.push({ x, y, ch: b.ch, vy: b.vy * (0.85 + rnd() * 0.3), ph: rnd() * 6.28 })
}

function buildWorld(cols, rows) {
  const fish = []
  let id = 0
  SPECIES.forEach((sp) => {
    for (let i = 0; i < sp.n; i++) {
      const art = [sp.rows, mirror(sp.rows)]
      const baseY = 3 + rnd() * Math.max(1, rows - 9)
      fish.push({
        art,
        w: art[0][0].length,
        h: sp.rows.length,
        x: rnd() * Math.max(1, cols - 12),
        y: baseY,
        baseY,
        goalY: baseY,
        dir: rnd() < 0.5 ? 1 : -1,
        speed: sp.speed * (0.8 + rnd() * 0.5),
        phase: rnd() * 6.28,
        freq: 0.5 + rnd() * 0.6,
        amp: 0.6 + rnd() * 1.2,
        color: COLORS[id++ % COLORS.length],
        glow: 0,
      })
    }
  })

  const weeds = Array.from({ length: Math.max(4, Math.round(cols / 14)) }, () => ({
    col: Math.floor(rnd() * cols),
    h: 4 + Math.floor(rnd() * Math.min(8, rows * 0.4)),
    ph: rnd() * 6.28,
  }))

  const twinkles = Array.from({ length: Math.round(cols / 3) }, () => ({
    x: rnd() * cols,
    y: 1 + rnd() * rows * 0.5,
    ph: rnd() * 6.28,
    per: 1.2 + rnd() * 2,
    ch: rnd() < 0.5 ? '`' : '.',
  }))

  /* Песок строится один раз, чтобы не мерцал */
  const sand = [rows - 2, rows - 1].map((y) =>
    Array.from({ length: cols }, (_, x) => SAND[(x * 73 + y * 151 + ((x * y) % 7) * 31) % SAND.length]).join(''),
  )

  const S = { cols, rows, fish, weeds, twinkles, sand, bubbles: [], food: [], spawn: 0 }
  for (let i = 0; i < 14; i++) addBubble(S, rnd() * cols, rnd() * rows)
  return S
}

function step(S, dt, t) {
  const { cols, rows } = S
  const floorY = rows - 3

  for (const f of S.food) {
    if (!f.landed) {
      f.y += 3.2 * dt
      f.x += Math.sin(t * 2 + f.ph) * 0.8 * dt
      if (f.y >= floorY) { f.y = floorY; f.landed = true }
    } else {
      f.life -= dt
    }
  }

  for (const f of S.fish) {
    const mouthX = f.dir > 0 ? f.x + f.w : f.x
    const midY = f.y + (f.h - 1) / 2
    let target = null
    let best = Infinity
    for (const fd of S.food) {
      if (fd.life <= 0) continue
      const d = Math.abs(fd.x - mouthX) + Math.abs(fd.y - midY) * 2
      if (d < best) { best = d; target = fd }
    }

    let speed = f.speed
    if (target && best < 60) {
      const dx = target.x - mouthX
      if (Math.abs(dx) > 1) f.dir = dx > 0 ? 1 : -1
      f.baseY += (target.y - (f.h - 1) / 2 - f.baseY) * Math.min(1, dt * 2.2)
      speed *= 1.7
      if (Math.abs(dx) < 1.6 && Math.abs(target.y - midY) < 1.4) {
        target.life = 0
        f.glow = 1
        for (let i = 0; i < 3; i++) addBubble(S, mouthX, midY - rnd())
      }
    } else {
      if (rnd() < dt * 0.04) f.dir *= -1
      if (rnd() < dt * 0.15) f.goalY = 3 + rnd() * Math.max(1, rows - 9)
      f.baseY += (f.goalY - f.baseY) * dt * 0.4
    }

    f.x += f.dir * speed * dt
    if (f.x < 1) { f.x = 1; f.dir = 1 }
    if (f.x > cols - f.w - 1) { f.x = cols - f.w - 1; f.dir = -1 }
    f.y = Math.min(Math.max(f.baseY + Math.sin(t * f.freq + f.phase) * f.amp * 0.5, 2), floorY - f.h)
    f.glow = Math.max(0, f.glow - dt * 0.8)

    if (rnd() < dt * 0.25) addBubble(S, f.dir > 0 ? f.x + f.w : f.x, f.y)
  }
  S.food = S.food.filter((f) => f.life > 0)

  S.spawn -= dt
  if (S.spawn <= 0) {
    S.spawn = 0.25 + rnd() * 0.5
    if (S.bubbles.length < 70) addBubble(S, rnd() * cols, floorY - 1)
  }
  for (const b of S.bubbles) {
    b.y -= b.vy * dt
    b.x += Math.sin(t * 1.6 + b.ph) * 0.9 * dt
  }
  S.bubbles = S.bubbles.filter((b) => b.y > 0.8)
}

function draw(ctx, S, t, m) {
  ctx.clearRect(0, 0, m.w, m.h)
  ctx.font = `${m.fs}px ${MONO}`
  ctx.textBaseline = 'top'

  /* Лучи света сверху */
  const g = ctx.createLinearGradient(0, 0, 0, m.h)
  g.addColorStop(0, 'rgba(255,255,255,0.2)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  for (let i = 0; i < 4; i++) {
    const x0 = m.w * (0.08 + i * 0.24) + Math.sin(t * 0.2 + i * 1.7) * m.w * 0.03
    ctx.beginPath()
    ctx.moveTo(x0, 0)
    ctx.lineTo(x0 + m.w * 0.06, 0)
    ctx.lineTo(x0 + m.w * 0.22, m.h)
    ctx.lineTo(x0 + m.w * 0.1, m.h)
    ctx.closePath()
    ctx.fill()
  }

  const put = (str, x, y, color, a = 1) => {
    ctx.globalAlpha = a
    ctx.fillStyle = color
    ctx.fillText(str, Math.round(x) * m.cw, Math.round(y) * m.lh)
  }

  /* Поверхность воды */
  let line = ''
  for (let x = 0; x < S.cols; x++) {
    const v = Math.sin(x * 0.45 + t * 2.2) + Math.sin(x * 0.17 - t * 1.3) * 0.6
    line += v > 0.9 ? '~' : v > -0.2 ? '-' : '_'
  }
  put(line, 0, 0, '#FFFFFF', 0.75)

  /* Блики на воде */
  for (const w of S.twinkles) {
    const a = Math.max(0, Math.sin((t / w.per) * 2 + w.ph)) ** 2 * 0.6
    if (a > 0.03) put(w.ch, w.x, w.y, '#FFFFFF', a)
  }

  /* Водоросли */
  for (const w of S.weeds) {
    for (let r = 0; r < w.h; r++) {
      const sway = Math.sin(t * 1.2 + w.ph + r * 0.55) * (r / w.h) * 1.6
      put(r % 2 ? '(' : ')', w.col + sway, S.rows - 3 - r, r > w.h * 0.6 ? '#9CFFD6' : '#2FD595', 0.9)
    }
  }

  /* Песок */
  put(S.sand[0], 0, S.rows - 2, '#FFF0B0', 0.6)
  put(S.sand[1], 0, S.rows - 1, '#FFF0B0', 0.85)

  for (const f of S.food) put('*', f.x, f.y, '#FFE27A', 0.95)

  for (const b of S.bubbles) put(b.ch, b.x, b.y, '#FFFFFF', 0.55 + (b.ch === 'O' ? 0.25 : 0))

  /* Рыбки светятся, особенно сразу после еды */
  for (const f of S.fish) {
    const art = f.dir > 0 ? f.art[0] : f.art[1]
    const y = Math.round(f.y)
    ctx.shadowColor = f.color
    ctx.shadowBlur = 8 + f.glow * 16
    art.forEach((r, i) => put(r, f.x, y + i, f.color))
    ctx.shadowBlur = 0
    const ri = art.findIndex((r) => r.includes('o'))
    if (ri >= 0) put('o', f.x + art[ri].indexOf('o'), y + ri, '#FFFFFF')
  }
  ctx.globalAlpha = 1
}

export default function AsciiAquarium() {
  const { t } = useLang()
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const feedRef = useRef(() => {})
  const [reduce] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const stage = stageRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let S = null
    let m = null
    let raf = 0
    let last = 0
    let time = 0
    let visible = true

    const resize = () => {
      const r = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(r.width * dpr)
      canvas.height = Math.round(r.height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const fs = Math.min(15, Math.max(10, Math.round(r.width / 62)))
      ctx.font = `${fs}px ${MONO}`
      const cw = ctx.measureText('M').width
      const lh = Math.round(fs * 1.2)
      m = { w: r.width, h: r.height, fs, cw, lh }
      const cols = Math.floor(r.width / cw)
      const rows = Math.floor(r.height / lh)
      if (!S || S.cols !== cols || S.rows !== rows) S = buildWorld(cols, rows)
      if (reduce) {
        for (let i = 0; i < 60; i++) step(S, 0.1, i * 0.1)
        draw(ctx, S, 3, m)
      }
    }

    const frame = (now) => {
      raf = 0
      if (!visible) return
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      time += dt
      step(S, dt, time)
      draw(ctx, S, time, m)
      raf = requestAnimationFrame(frame)
    }

    const start = () => {
      if (raf || reduce) return
      last = performance.now()
      raf = requestAnimationFrame(frame)
    }

    const feed = (cx, cy) => {
      if (S.food.length > 40) return
      for (let i = 0; i < 4; i++) {
        S.food.push({ x: cx + (rnd() - 0.5) * 4, y: cy + rnd() * 1.5, ph: rnd() * 6.28, landed: false, life: 12 })
      }
    }

    feedRef.current = () => feed(2 + rnd() * (S.cols - 4), 1)

    const onPointerDown = (e) => {
      const r = stage.getBoundingClientRect()
      feed((e.clientX - r.left) / m.cw, Math.max(1, (e.clientY - r.top) / m.lh))
    }

    resize()
    start()
    const ro = new ResizeObserver(resize)
    ro.observe(stage)
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) start()
    })
    io.observe(stage)
    stage.addEventListener('pointerdown', onPointerDown)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      stage.removeEventListener('pointerdown', onPointerDown)
    }
  }, [reduce])

  return (
    <div className="aqua">
      <div ref={stageRef} className="aqua-stage" role="img" aria-label={t('room.aria')}>
        <canvas ref={canvasRef} className="aqua-canvas" />
        <span className="aqua-orb aqua-orb-1" aria-hidden="true" />
        <span className="aqua-orb aqua-orb-2" aria-hidden="true" />
        <span className="aqua-orb aqua-orb-3" aria-hidden="true" />
        <span className="aqua-gloss" aria-hidden="true" />
      </div>

      <div className="aqua-bar">
        <p className="aqua-hint">{t('room.hint')}</p>
        {!reduce && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => feedRef.current()}>
            {t('room.feed')}
          </button>
        )}
      </div>
    </div>
  )
}
