import { Link } from 'react-router-dom'
import { getCaseStudies, HOME_SLUGS } from '../data/caseStudies.js'
import { getInProgress } from '../data/inProgress.js'
import { getWorkplaces } from '../data/workplaces.js'
import WorkGrid from '../components/WorkGrid.jsx'
import { useLang } from '../i18n/LanguageContext.jsx'
import './home.css'

const isCurrent = (w) => /сейчас|now/i.test(w.dates)

export default function Home() {
  const { lang, t } = useLang()
  const workplaces = getWorkplaces(lang)
  const current = workplaces.filter(isCurrent)
  const previous = workplaces.filter((w) => !isCurrent(w))

  const cases = HOME_SLUGS
    .map((slug) => getCaseStudies(lang).find((c) => c.slug === slug))
    .filter(Boolean)
  const inProgress = getInProgress(lang).filter((p) => p.onHome)

  const items = [
    ...cases.map((c) => ({
      key: c.slug, to: `/case/${c.slug}`, name: c.company || c.title,
      kind: c.status || c.tags?.[0], year: c.year, cover: c.coverImage,
    })),
    ...inProgress.map((p) => ({
      key: p.id, to: p.href || null, name: p.title, kind: p.status, year: p.year, cover: p.coverImage,
    })),
  ]

  return (
    <>
      <section className="hero">
        <div className="wrap hero-inner">
          <p className="status-line">{t('common.openToWork')}</p>

          <h1 className="hero-title">
            {t('home.heroTitleLine1')}
            <br className="hero-br" /> {t('home.heroTitleLine2')}
          </h1>

          <p className="hero-lead">{t('home.heroLead')}</p>

          <div className="who">
            <div>
              <h2 className="who-label">{t('home.currently')}</h2>
              {current.map((w) => (
                <p key={w.id} className="who-line">{w.role} @ {w.company}</p>
              ))}
            </div>
            <div>
              <h2 className="who-label">{t('home.previously')}</h2>
              <p className="who-line">
                {previous.map((w) => `${w.role} @ ${w.company}`).join(', ')}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="work" className="wrap wg-section" aria-label={t('home.casesTitle')}>
        <WorkGrid items={items} />
        <p className="wg-all">
          <Link to="/cases" className="arrow-link">{t('home.allProjects')} →</Link>
        </p>
      </section>
    </>
  )
}
