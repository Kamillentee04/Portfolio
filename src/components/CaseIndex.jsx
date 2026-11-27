import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLang } from '../i18n/LanguageContext.jsx'
import './caseIndex.css'

/* Список проектов строками. Обложка проявляется рядом с курсором. */
export default function CaseIndex({ items }) {
  const { t } = useLang()
  const [active, setActive] = useState(null)
  const preview = useRef(null)

  const onMove = (e) => {
    if (preview.current) {
      preview.current.style.transform = `translate3d(${e.clientX + 28}px, ${e.clientY - 100}px, 0)`
    }
  }

  return (
    <div className="cidx" onPointerMove={onMove} onPointerLeave={() => setActive(null)}>
      <ul className="cidx-list">
        {items.map((c, i) => (
          <li key={c.slug}>
            <Link
              to={`/case/${c.slug}`}
              className="cidx-row"
              aria-label={`${t('card.open')}: ${c.title}`}
              onPointerEnter={() => setActive(c)}
              onFocus={() => setActive(c)}
              onBlur={() => setActive(null)}
            >
              <span className="cidx-num">{String(i + 1).padStart(2, '0')}</span>
              <span className="cidx-main">
                <span className="cidx-name">{c.company}</span>
                <span className="cidx-title">{c.title}</span>
              </span>
              <span className="cidx-tag">{c.tags?.[0]}</span>
              <span className="cidx-year">{c.status || c.year}</span>
              <span className="cidx-arrow" aria-hidden="true">↗</span>
            </Link>
          </li>
        ))}
      </ul>

      <div ref={preview} className={`cidx-preview ${active?.coverImage ? 'is-on' : ''}`} aria-hidden="true">
        {active?.coverImage && <img src={active.coverImage} alt="" />}
      </div>
    </div>
  )
}
