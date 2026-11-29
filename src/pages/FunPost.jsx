import { useParams, Link, Navigate } from 'react-router-dom'
import ImageSlot from '../components/ImageSlot.jsx'
import { getFunPosts } from '../data/funPosts.js'
import { useLang } from '../i18n/LanguageContext.jsx'
import './caseStudy.css'
import './customCaseStudy.css'
import './funPost.css'

const IS_DEV = import.meta.env.DEV

/* «Хакатоны» и «Хакатон» — один и тот же корень, второй раз не повторяем */
const sameWord = (a = '', b = '') => a.slice(0, 6).toLowerCase() === b.slice(0, 6).toLowerCase()

/* Страница мини-истории. Контент берётся из src/data/funPosts.js:
   главы (sections) с абзацами, цитатой (quote) и фото (photos). */
function Photos({ photos, showEmpty }) {
  const shown = photos.filter((ph) => ph.src || showEmpty)
  if (!shown.length) return null
  return (
    <div className={`fp-photos fp-photos-${Math.min(shown.length, 3)}`}>
      {shown.map((ph, i) => (
        <figure className="fp-photo" key={i}>
          <div style={{ aspectRatio: ph.ratio || '4/3' }} className="fp-photo-frame">
            <ImageSlot src={ph.src} label={ph.caption} className="fp-photo-img" />
          </div>
          {ph.caption && ph.src && <figcaption>{ph.caption}</figcaption>}
        </figure>
      ))}
    </div>
  )
}

export default function FunPost() {
  const { id } = useParams()
  const { lang, t } = useLang()
  const posts = getFunPosts(lang)
  const idx = posts.findIndex((p) => p.id === id)
  const post = posts[idx]

  if (!post) return <Navigate to="/fun" replace />

  const next = posts.length > 1 ? posts[(idx + 1) % posts.length] : null
  const category = t(`fun.filters.${post.category}`)
  /* Заглушки фото видны, пока запись помечена soon, и в `npm run dev` */
  const showEmpty = Boolean(post.soon) || IS_DEV

  return (
    <article className="case fun-post">
      <div className="wrap case-topbar">
        <nav className="cs-crumb" aria-label="breadcrumb">
          <Link to="/fun">{t('nav.fun')}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{post.title}</span>
        </nav>
        <span className="case-counter">{category}</span>
      </div>

      <header className="wrap cs-title-block">
        {post.soon && <p className="cs-status">{t('fun.draft')}</p>}
        <p className="cs-kicker">
          {[category, sameWord(category, post.subtitle) ? null : post.subtitle].filter(Boolean).join(' · ')}
        </p>
        <h1>{post.title}</h1>
        {post.intro && <p className="cs-subtitle">{post.intro}</p>}
      </header>

      {post.facts?.length > 0 && (
        <section className="wrap">
          <dl className="cs-facts">
            {post.facts.map((f) => (
              <div className="cs-fact" key={f.label}>
                <dt className="cs-fact-label">{f.label}</dt>
                <dd className="cs-fact-value">{f.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {(post.image || showEmpty) && (
        <section className="wrap cs-cover">
          <ImageSlot src={post.image} label={post.title} size="1400×900" className="cs-cover-image" />
        </section>
      )}

      {post.sections?.map((block, i) => (
        <section className="wrap cs-block fp-chapter" key={i}>
          <div className="cs-block-head">
            <span className="cs-block-num">{String(i + 1).padStart(2, '0')}</span>
            <h2 className="cs-block-title">{block.title}</h2>
          </div>
          <div className="cs-text">
            {block.paragraphs.map((p, j) => <p key={j}>{p}</p>)}
          </div>
          {block.quote && (
            <blockquote className="fp-quote">
              <p>{block.quote.text}</p>
              {block.quote.by && <cite>{block.quote.by}</cite>}
            </blockquote>
          )}
          {block.photos?.length > 0 && <Photos photos={block.photos} showEmpty={showEmpty} />}
        </section>
      ))}

      <nav className="wrap case-next" aria-label={t('fun.back')}>
        {next && next.id !== post.id && (
          <Link to={`/fun/${next.id}`} className="case-next-card">
            <span className="label">{t('fun.nextStory')}</span>
            <span className="case-next-title">{next.title}</span>
            <span className="arrow-link">{t('fun.open')} →</span>
          </Link>
        )}
        <Link to="/fun" className="btn btn-ghost">{t('fun.back')}</Link>
      </nav>
    </article>
  )
}
