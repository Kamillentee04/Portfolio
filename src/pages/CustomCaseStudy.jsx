import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ImageSlot from '../components/ImageSlot.jsx'
import { getCaseStudies } from '../data/caseStudies.js'
import { useLang } from '../i18n/LanguageContext.jsx'
import './customCaseStudy.css'

export default function CustomCaseStudy({ item }) {
  const { lang, t } = useLang()
  const caseStudies = getCaseStudies(lang)
  const coverImages = item.images?.cover || []

  /* Нумеруем только блоки с заголовком: 01, 02, 03… без пропусков */
  let n = 0
  const blocks = item.customSections.map((block) => ({
    block,
    number: block.title ? ++n : null,
    id: block.title ? `cs-sec-${n}` : undefined,
  }))
  const tocItems = blocks.filter((b) => b.id).map((b) => ({ id: b.id, number: b.number, label: b.block.title }))

  const currentIndex = caseStudies.findIndex((c) => c.slug === item.slug)
  const nextCase = caseStudies[(currentIndex + 1) % caseStudies.length]
  const hasNext = nextCase && nextCase.slug !== item.slug

  return (
    <article className="case">
      {/* ── Шапка кейса ─────────────────────────────── */}
      <div className="wrap case-topbar">
        <nav className="cs-crumb" aria-label="breadcrumb">
          <Link to="/#work">{t('caseStudy.crumbRoot')}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{item.company || item.title}</span>
        </nav>
        <span className="case-counter">
          {String(currentIndex + 1).padStart(2, '0')} / {String(caseStudies.length).padStart(2, '0')}
        </span>
      </div>

      <header className="wrap cs-title-block">
        {item.status && <p className="cs-status">{item.status}</p>}
        <p className="cs-kicker">
          {[item.company, item.year, item.tags?.[0]].filter(Boolean).join(' · ')}
        </p>
        <h1>{item.title}</h1>
        {item.heroSubtitle && <p className="cs-subtitle">{item.heroSubtitle}</p>}
      </header>

      {/* Паспорт проекта */}
      {item.facts?.length > 0 && (
        <section className="wrap">
          <dl className="cs-facts">
            {item.facts.map((f) => (
              <div className="cs-fact" key={f.label}>
                <dt className="cs-fact-label">{f.label}</dt>
                <dd className="cs-fact-value">{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section className="wrap cs-cover">
        <ImageSlot
          src={coverImages[0]}
          label={`${t('caseStudy.coverOf')} — ${item.company}`}
          size="1600×900"
          className="cs-cover-image"
        />
      </section>

      {/* ── Содержательные блоки ────────────────────── */}
      {blocks.map(({ block, number, id }, i) => (
        <Block key={i} id={id} block={block} number={number} company={item.company} t={t} />
      ))}

      <CaseToc items={tocItems} label={t('caseStudy.contents')} />

      {/* ── Переход к следующему кейсу ──────────────── */}
      <nav className="wrap case-next" aria-label={t('caseStudy.otherCases')}>
        {hasNext && (
          <Link to={`/case/${nextCase.slug}`} className="case-next-card">
            <span className="label">{t('caseStudy.nextCase')}</span>
            <span className="case-next-title">{nextCase.title}</span>
            <span className="arrow-link">
              {t('caseStudy.open')}
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h13M13 6l6 6-6 6" />
              </svg>
            </span>
          </Link>
        )}
        <Link to="/" className="btn btn-ghost">{t('caseStudy.backToList')}</Link>
      </nav>
    </article>
  )
}

/* ── Обёртка блока: номер + заголовок + содержимое ─────────── */
function Block({ id, block, number, company, t }) {
  const wide = ['screens', 'table', 'cjm', 'compare', 'matrix'].includes(block.type)

  return (
    <section id={id} className={`wrap cs-block ${wide ? 'cs-block-wide' : ''}`}>
      {block.title && (
        <div className="cs-block-head">
          <span className="cs-block-num">{String(number).padStart(2, '0')}</span>
          <h2 className="cs-block-title">{block.title}</h2>
        </div>
      )}
      <BlockBody block={block} company={company} t={t} />
    </section>
  )
}

function BlockBody({ block, company, t }) {
  switch (block.type) {
    case 'text':
      return (
        <div className={`cs-text ${block.fullWidth ? 'cs-text-full' : ''}`}>
          {block.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )

    case 'cards':
      return (
        <div className="cs-card-grid" style={{ '--cs-cols': block.columns || 2 }}>
          {block.items.map((it, i) => (
            <div key={i} className="cs-card">
              {it.title && <h3>{it.title}</h3>}
              {it.text && <p>{it.text}</p>}
              {it.list && <ul>{it.list.map((li, j) => <li key={j}>{li}</li>)}</ul>}
            </div>
          ))}
        </div>
      )

    case 'twoColumn':
      return (
        <div className="cs-two-col">
          {block.items.map((it, i) => (
            <div key={i} className="cs-card">
              <h3>{it.title}</h3>
              {it.list ? (
                <ul>{it.list.map((li, j) => <li key={j}>{li}</li>)}</ul>
              ) : (
                <p>{it.text}</p>
              )}
            </div>
          ))}
        </div>
      )

    case 'checklist':
      return (
        <div className={`cs-checklist ${block.items.length > 5 ? 'cs-checklist-split' : ''}`}>
          <ul>{block.items.map((it, i) => <li key={i}>{it}</li>)}</ul>
        </div>
      )

    case 'pills':
      return (
        <div className="pills-card">
          {block.items.map((p) => (
            <span key={p} className="report-pill">{p}</span>
          ))}
        </div>
      )

    case 'combo':
      return (
        <div className="cs-combo">
          {block.columns.map((col, i) => (
            <div className="cs-combo-col" key={i}>
              {col.title && <h3 className="cs-combo-title">{col.title}</h3>}
              {col.type === 'checklist' && (
                <div className="cs-checklist cs-checklist-plain">
                  <ul>{col.items.map((it, j) => <li key={j}>{it}</li>)}</ul>
                </div>
              )}
              {col.type === 'pills' && (
                <div className="pills-card cs-pills-plain">
                  {col.items.map((p) => (
                    <span key={p} className="report-pill">{p}</span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )

    case 'imageText':
      return (
        <div className="cs-image-text">
          <div className="cs-text">
            {block.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
          </div>
          <figure className="cs-figure">
            <ImageSlot src={block.imageSrc} label={block.imageLabel} size={block.imageSize || '900×700'} />
            {block.imageLabel && <figcaption>{block.imageLabel}</figcaption>}
          </figure>
        </div>
      )

    case 'timeline':
      return (
        <ol className="cs-steps">
          {block.steps.map((s, i) => (
            <li className="cs-step" key={i}>
              <span className="cs-step-num">{String(i + 1).padStart(2, '0')}</span>
              <span className="cs-step-label">{s}</span>
            </li>
          ))}
        </ol>
      )

    case 'screens':
      return (
        <div className="cs-screens">
          {block.items.map((s, i) => (
            <figure className="cs-figure" key={i}>
              <ImageSlot
                src={s.src}
                label={s.label || `${t('caseStudy.screenOf')} — ${company}`}
                size={s.size || '1400×1000'}
                tall={s.tall}
              />
              {s.caption && <figcaption>{s.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )

    case 'compare':
      return (
        <>
          <div className="cs-compare-images">
            <figure className="cs-figure">
              <p className="cs-compare-label cs-compare-before">{t('caseStudy.before')}</p>
              <ImageSlot src={block.beforeSrc} label={t('caseStudy.oldScreen')} size="900×1100" />
            </figure>
            <figure className="cs-figure">
              <p className="cs-compare-label cs-compare-after">{t('caseStudy.after')}</p>
              <ImageSlot src={block.afterSrc} label={t('caseStudy.newScreen')} size="900×1100" />
            </figure>
          </div>
          <div className="cs-checklist">
            <ul>{block.changes.map((c, i) => <li key={i}>{c}</li>)}</ul>
          </div>
        </>
      )

    case 'table':
      return (
        <ScrollBox>
          <table className="cs-table">
            <thead>
              <tr>
                <th className="cs-table-num">{t('caseStudy.tableNum')}</th>
                <th>{block.columns?.[0] || t('caseStudy.tableNote')}</th>
                <th>{block.columns?.[1] || t('caseStudy.tableReason')}</th>
              </tr>
            </thead>
            <tbody>
              {block.items.map((row, i) => (
                <tr key={i}>
                  <td className="cs-table-num">{i + 1}</td>
                  <td>{row.note}</td>
                  <td>{row.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollBox>
      )

    case 'cjm':
  return (
    <>
      {/* Десктоп: таблица с горизонтальным скроллом */}
      <ScrollBox hint={t('caseStudy.scrollHint')} className="cs-cjm-desktop">
        <table className="cs-cjm-table">
          <thead>
            <tr>
              <th className="cs-cjm-row-label">{t('caseStudy.cjm.step')}</th>
              {block.columns.map((c, i) => <th key={i}>{c.step}</th>)}
            </tr>
          </thead>
          <tbody>
            <CjmRow label={t('caseStudy.cjm.result')} columns={block.columns} field="result" />
            <CjmRow label={t('caseStudy.cjm.barrier')} columns={block.columns} field="barrier" />
            <CjmRow label={t('caseStudy.cjm.emotion')} columns={block.columns} field="emotion" emoji />
            <CjmRow label={t('caseStudy.cjm.quote')} columns={block.columns} field="quote" quote t={t} />
            <CjmRow label={t('caseStudy.cjm.context')} columns={block.columns} field="context" />
            <CjmRow label={t('caseStudy.cjm.driver')} columns={block.columns} field="driver" />
            <CjmRow label={t('caseStudy.cjm.improvement')} columns={block.columns} field="improvement" />
          </tbody>
        </table>
      </ScrollBox>

      {/* Мобильная версия: карточки-аккордеоны, один шаг = одна карточка */}
      <div className="cs-cjm-cards">
        {block.columns.map((c, i) => (
          <details className="cs-cjm-card" key={i} open={i === 0}>
            <summary>
              <span className="cs-cjm-card-num">{String(i + 1).padStart(2, '0')}</span>
              <span className="cs-cjm-card-step">{c.step}</span>
            </summary>
            <dl className="cs-cjm-card-body">
              <div><dt>{t('caseStudy.cjm.result')}</dt><dd>{c.result}</dd></div>
              <div><dt>{t('caseStudy.cjm.barrier')}</dt><dd>{c.barrier}</dd></div>
              <div><dt>{t('caseStudy.cjm.emotionOne')}</dt><dd>{c.emotion}</dd></div>
              <div><dt>{t('caseStudy.cjm.quoteOne')}</dt><dd>{t('caseStudy.quoteOpen')}{c.quote}{t('caseStudy.quoteClose')}</dd></div>
              <div><dt>{t('caseStudy.cjm.context')}</dt><dd>{c.context}</dd></div>
              <div><dt>{t('caseStudy.cjm.driver')}</dt><dd>{c.driver}</dd></div>
              <div><dt>{t('caseStudy.cjm.improvement')}</dt><dd>{c.improvement}</dd></div>
            </dl>
          </details>
        ))}
      </div>
    </>
  )

    case 'matrix':
      return (
        <>
          <ScrollBox hint={t('caseStudy.scrollHint')}>
            <table className="cs-table cs-matrix">
              <thead>
                <tr>
                  {block.columns.map((c, i) => <th key={i}>{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, i) => (
                  <tr key={i}>
                    {row.map((cell, j) => (
                      <td
                        key={j}
                        className={[
                          block.numericCols?.includes(j) ? 'cs-matrix-num' : '',
                          j === 0 ? 'cs-matrix-first' : '',
                        ].join(' ')}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollBox>
          {block.footer && (
            <div className="cs-checklist cs-matrix-footer">
              <ul>{block.footer.map((f, i) => <li key={i}>{f}</li>)}</ul>
            </div>
          )}
        </>
      )

    case 'takeaways':
      return (
        <div className="cs-takeaways">
          {block.items.map((it, i) => (
            <div className="cs-take" key={i}>
              <h3>{it.title}</h3>
              <p>{it.text}</p>
            </div>
          ))}
        </div>
      )

    case 'note':
      return <p className="cs-note">{block.text}</p>

    case 'conclusion':
      return (
        <div className="cs-conclusion">
          {block.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )

    default:
      return null
  }
}

/* Оглавление справа (как у Rachel Chen): подсвечивает раздел, который сейчас на экране.
   Показывается только на широких экранах — см. customCaseStudy.css */
function CaseToc({ items, label }) {
  const [active, setActive] = useState(items[0]?.id)

  const ids = items.map((i) => i.id).join('|')

  useEffect(() => {
    const els = ids.split('|').map((id) => document.getElementById(id)).filter(Boolean)
    if (!els.length || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-110px 0px -62% 0px', threshold: 0 },
    )
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [ids])

  if (items.length < 3) return null

  const go = (e, id) => {
    e.preventDefault()
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setActive(id)
  }

  return (
    <nav className="cs-toc" aria-label={label}>
      <p className="cs-toc-label">{label}</p>
      <ol>
        {items.map((it) => (
          <li key={it.id}>
            <a href={`#${it.id}`} className={active === it.id ? 'is-active' : ''} onClick={(e) => go(e, it.id)}>
              <span>{String(it.number).padStart(2, '0')}</span>
              {it.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function ScrollBox({ children, hint, className = '' }) {
  return (
    <div className={`cs-scrollbox ${className}`}>
      <div className="cs-scrollbox-inner" tabIndex={0} role="group">
        {children}
      </div>
      {hint && <p className="cs-scrollbox-hint">{hint}</p>}
    </div>
  )
}

function CjmRow({ label, columns, field, emoji, quote, t }) {
  return (
    <tr>
      <td className="cs-cjm-row-label">{label}</td>
      {columns.map((c, i) => (
        <td key={i} className={emoji ? 'cs-cjm-emoji' : quote ? 'cs-cjm-quote' : ''}>
          {quote ? `${t('caseStudy.quoteOpen')}${c[field]}${t('caseStudy.quoteClose')}` : c[field]}
        </td>
      ))}
    </tr>
  )
}
