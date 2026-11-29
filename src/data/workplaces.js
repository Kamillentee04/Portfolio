/* Места работы — блок «Сейчас / Раньше» на главной.
   current: true — показывается в «Сейчас», иначе в «Раньше». */

const workplaces = [
  { id: 'nedra', company: 'Nedra', tag: 'Muveti', current: true,
    role: { ru: 'Product Designer', en: 'Product Designer' },
    dates: { ru: '2026 – сейчас', en: '2026 – now' } },
  { id: 'qbots', company: 'qBots', tag: 'MedTech', current: false,
    role: { ru: 'UX/UI дизайнер', en: 'UX/UI Designer' },
    dates: { ru: '2026 – сейчас', en: '2026 – now' } },
  { id: 'prodengi', company: 'Prodengi Group', tag: 'FinTech', current: false,
    role: { ru: 'UX/UI дизайнер', en: 'UX/UI Designer' },
    dates: { ru: '2025 – 2026', en: '2025 – 2026' } },
]

export function getWorkplaces(lang = 'ru') {
  return workplaces.map((w) => ({
    ...w,
    role: w.role[lang] ?? w.role.ru,
    dates: w.dates[lang] ?? w.dates.ru,
  }))
}
