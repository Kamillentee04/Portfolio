/* Единая точка входа для кейсов.
   Русская версия — caseStudies.ru.js, английская — caseStudies.en.js.
   Кейсы в работе — caseStudies.soon.js.
   Порядок на главной задаётся списком ORDER ниже. */

import ru from './caseStudies.ru.js'
import en from './caseStudies.en.js'
import soon from './caseStudies.soon.js'

const byLang = { ru, en }

const ORDER = [
  'alma-tv',
  'prodengi-credit-rating',
  're-kassa',
  'coursiv-selling-page',
  'qmed-ai',
]

/* Кейсы, скрытые с сайта (на время переработки).
   Чтобы вернуть кейс — удалите его slug из этого списка. */
const HIDDEN_SLUGS = ['alma-tv', 're-kassa', 'qmed-ai']

export function getCaseStudies(lang = 'ru') {
  /* В `npm run dev` скрытые кейсы видны — чтобы их можно было оформлять;
     на готовом сайте (npm run build) они по-прежнему скрыты. */
  const all = [...(byLang[lang] || ru), ...(soon[lang] || soon.ru)].filter(
    (c) => import.meta.env.DEV || !HIDDEN_SLUGS.includes(c.slug),
  )
  const rank = (slug) => {
    const i = ORDER.indexOf(slug)
    return i === -1 ? ORDER.length : i
  }
  return all.sort((a, b) => rank(a.slug) - rank(b.slug))
}

/* Кейсы, которые показываются на главной (в этом порядке).
   Остальные видны на странице «Все проекты». */
export const HOME_SLUGS = ['alma-tv', 'prodengi-credit-rating', 're-kassa', 'coursiv-selling-page']

export default ru
