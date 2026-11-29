import { Link } from 'react-router-dom'
import { getContacts } from '../data/contacts.js'
import { getAbout, gallery, tools } from '../data/about.js'
import { getWorkplaces } from '../data/workplaces.js'
import { useLang } from '../i18n/LanguageContext.jsx'
import './about.css'

const IS_DEV = import.meta.env.DEV
const isNow = (dates) => /сейчас|настоящее|now|present/i.test(dates)

/* «Февраль 2026 — настоящее время» → «2026 – сейчас» */
function years(dates, nowLabel) {
  const ys = dates.match(/\d{4}/g) || []
  if (!ys.length) return dates
  const start = ys[0]
  const end = isNow(dates) ? nowLabel : ys[ys.length - 1]
  return start === end ? start : `${start} – ${end}`
}

function Photo({ img, lang, slotLabel }) {
  const alt = img.alt?.[lang] ?? img.alt?.ru ?? ''
  const style = { aspectRatio: img.ratio || '4/3' }
  if (img.src) {
    return (
      <figure className="ab-photo" style={style}>
        <img src={img.src} alt={alt} loading="lazy" />
      </figure>
    )
  }
  /* Заглушки видны только в `npm run dev` — на готовом сайте пустые кадры скрыты */
  if (!IS_DEV) return null
  return (
    <figure className="ab-photo ab-photo-empty" style={style}>
      <span>{slotLabel}</span>
      <small>{alt}</small>
    </figure>
  )
}

export default function About() {
  const { lang, t } = useLang()
  const contacts = getContacts(lang)
  const data = getAbout(lang)
  const nowLabel = lang === 'ru' ? 'сейчас' : 'now'

  /* Строки списка: текущие места (из workplaces) + весь опыт из about.js */
  const jobs = data.experience.map((j) => ({
    company: j.company,
    role: j.role,
    year: years(j.dates, nowLabel),
    current: isNow(j.dates),
  }))
  getWorkplaces(lang)
    .filter((w) => isNow(w.dates) && !jobs.some((j) => j.company.toLowerCase() === w.company.toLowerCase()))
    .reverse()
    .forEach((w) => jobs.unshift({ company: w.company, role: w.role, year: years(w.dates, nowLabel), current: true }))

  const current = jobs.filter((j) => j.current)
  const previous = jobs.filter((j) => !j.current)

  const sections = gallery
    .map((g) => ({
      ...g,
      shown: g.images.filter((img) => img.src || IS_DEV),
    }))
    .filter((g) => g.shown.length > 0)

  const [lead, ...rest] = data.bio

  return (
    <article className="about-page">
      {/* ── Текст о себе ─────────────────────────────── */}
      <header className="wrap about-wrap ab-intro">
        <h1 className="ab-lead">{lead}</h1>
        {rest.map((p, i) => <p className="ab-p" key={i}>{p}</p>)}
        {data.outside && <p className="ab-p">{data.outside}</p>}
        <p className="ab-p ab-open">
          <span className="ab-dot" aria-hidden="true" />
          {data.closing}
        </p>
        <p className="ab-links">
          <Link to="/contact" className="arrow-link">{t('common.writeMe')} →</Link>
          <a href={contacts.resume} target="_blank" rel="noreferrer" className="arrow-link">{t('about.resume')} ↗</a>
        </p>
      </header>

      {/* ── Список мест ──────────────────────────────── */}
      <section className="wrap about-wrap ab-jobs" aria-label={t('about.sections.experience')}>
        {current.length > 0 && (
          <>
            <h2 className="ab-label">{t('about.now')}</h2>
            <ul className="ab-list">
              {current.map((j) => (
                <li className="ab-row is-current" key={j.company + j.year}>
                  <span className="ab-company">{j.company}</span>
                  <span className="ab-role">{j.role}</span>
                  <span className="ab-year">{j.year}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {previous.length > 0 && (
          <>
            <h2 className="ab-label">{t('about.before')}</h2>
            <ul className="ab-list">
              {previous.map((j) => (
                <li className="ab-row" key={j.company + j.year}>
                  <span className="ab-company">{j.company}</span>
                  <span className="ab-role">{j.role}</span>
                  <span className="ab-year">{j.year}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* ── Фотосекции «01 / Я» ──────────────────────── */}
      {sections.map((g, i) => (
        <section className="wrap about-wrap ab-gallery" key={g.id}>
          <h2 className="ab-gal-title">
            <span>{String(i + 1).padStart(2, '0')}</span>
            <i aria-hidden="true">/</i>
            {g.title[lang] ?? g.title.ru}
          </h2>
          <div className={`ab-photos ab-photos-${g.shown.length}`}>
            {g.shown.map((img, j) => (
              <Photo key={j} img={img} lang={lang} slotLabel={t('about.photoSlot')} />
            ))}
          </div>
        </section>
      ))}

      {/* ── Подробности: то, что обычно лежит в резюме ─ */}
      <section className="wrap about-wrap ab-more" aria-label={t('about.more')}>
        <h2 className="ab-label">{t('about.more')}</h2>

        <details className="ab-acc">
          <summary>{t('about.sections.experience')}</summary>
          <div className="ab-acc-body">
            {data.experience.map((job, i) => (
              <div className="ab-job" key={i}>
                <p className="ab-job-head">
                  <b>{job.company}</b>
                  <span>{job.role}{job.location ? ` · ${job.location}` : ''} · {job.dates}</span>
                </p>
                {job.bullets.length > 0 && (
                  <ul>{job.bullets.map((b, j) => <li key={j}>{b}</li>)}</ul>
                )}
              </div>
            ))}
          </div>
        </details>

        <details className="ab-acc">
          <summary>{t('about.sections.education')} · {t('about.sections.courses')}</summary>
          <div className="ab-acc-body">
            {[...data.education.map((e) => ({ dates: e.dates, a: e.school, b: e.program })),
              ...data.courses.map((c) => ({ dates: c.dates, a: c.program, b: c.school }))].map((r, i) => (
              <p className="ab-edu" key={i}>
                <span>{r.dates}</span>
                <b>{r.a}</b>
                <em>{r.b}</em>
              </p>
            ))}
          </div>
        </details>

        <details className="ab-acc">
          <summary>{t('about.sections.skills')} · {t('about.sections.tools')}</summary>
          <div className="ab-acc-body">
            <div className="pill-cloud">
              {data.skills.map((s) => <span className="skill-pill" key={s}>{s}</span>)}
            </div>
            <div className="ab-tools">
              {tools.map((tool) => (
                <span className="ab-tool" key={tool.name}>
                  <img src={`/${tool.icon}`} alt="" aria-hidden="true" />
                  {tool.name}
                </span>
              ))}
            </div>
          </div>
        </details>

        <details className="ab-acc">
          <summary>{t('about.sections.languages')}</summary>
          <div className="ab-acc-body">
            <div className="pill-cloud">
              {data.languages.map((l) => (
                <span className="skill-pill" key={l.name}>{l.name} <span className="chip-level">{l.level}</span></span>
              ))}
            </div>
          </div>
        </details>
      </section>
    </article>
  )
}
