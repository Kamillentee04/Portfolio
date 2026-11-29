/* Кейсы в работе — шаблонные страницы.
   Тексты-заглушки замените на реальные: поля facts, heroSubtitle и customSections.
   Когда кейс будет готов, при желании перенесите его в caseStudies.ru.js / .en.js. */

import { almaTv, reKassa } from './caseStudies.star.ru.js'

const L = {
  ru: {
    status: 'В разработке',
    summary: 'Кейс в работе — на странице пока шаблон.',
    subtitle: 'Кейс в работе: на странице шаблон, финальный текст появится позже.',
    role: 'Product Designer',
    facts: ['Компания', 'Роль', 'Индустрия', 'Инструменты', 'Цель'],
    tools: 'Figma',
    dash: '—',
    note: 'Это шаблон страницы. Заголовки блоков останутся, а текст будет заменён на реальный.',
    overview: 'Обзор',
    overviewText: [
      'Одной-двумя фразами: что за продукт, для кого он и какую задачу решает.',
      'Моя роль и контекст: с кем работала, сколько длился проект и что именно я делала.',
    ],
    problem: 'Проблема',
    business: 'Бизнес',
    user: 'Пользователь',
    businessList: ['Какую бизнес-задачу нужно было решить.', 'Какие метрики хотели улучшить.'],
    userList: ['С какими трудностями сталкивались пользователи.', 'Что мешало им дойти до цели.'],
    exploration: 'Исследование вариантов',
    options: [
      { title: 'Вариант 1', text: 'Идея в одном-двух предложениях и скриншот. Что в ней сработало, а что нет.' },
      { title: 'Вариант 2', text: 'Другой подход к той же задаче. Почему он оказался слабее или сильнее.' },
      { title: 'Вариант 3', text: 'Ещё одно направление — можно удалить, если вариантов было два.' },
    ],
    decisions: 'Ключевые решения',
    decisionsList: [
      { title: 'Решение 1: что именно выбрала', text: 'Почему это решение лучше остальных и какой компромисс за ним стоит.' },
      { title: 'Решение 2: что именно выбрала', text: 'Что изменилось для пользователя и как это связано с метриками.' },
    ],
    solution: 'Решение',
    solutionText: ['Что получилось в итоге: ключевые экраны и сценарии, что изменилось и почему.'],
    screens: [['Ключевой экран 1', 'Подпись: что на экране'], ['Ключевой экран 2', 'Подпись: что на экране']],
    reflection: 'Выводы',
    takeaways: [
      { title: 'Главный вывод 1', text: 'Чему меня научил этот проект — одним-двумя предложениями.' },
      { title: 'Главный вывод 2', text: 'Что я бы сделала иначе или возьму в следующий проект.' },
    ],
  },
  en: {
    status: 'In progress',
    summary: 'Case study in progress — the page is a template for now.',
    subtitle: 'Case study in progress: this page is a template, the final text will follow.',
    role: 'Product Designer',
    facts: ['Company', 'Role', 'Industry', 'Tools', 'Goal'],
    tools: 'Figma',
    dash: '—',
    note: 'This is a page template. The block headings will stay, the text will be replaced with the real thing.',
    overview: 'Overview',
    overviewText: [
      'One or two sentences: what the product is, who it is for and what problem it solves.',
      'My role and context: who I worked with, how long the project lasted and what exactly I did.',
    ],
    problem: 'Problem',
    business: 'Business',
    user: 'User',
    businessList: ['What business problem had to be solved.', 'Which metrics we wanted to improve.'],
    userList: ['What difficulties users ran into.', 'What stopped them from reaching their goal.'],
    exploration: 'Exploration',
    options: [
      { title: 'Option 1', text: 'The idea in a sentence or two, plus a screenshot. What worked and what did not.' },
      { title: 'Option 2', text: 'A different approach to the same problem. Why it turned out weaker or stronger.' },
      { title: 'Option 3', text: 'One more direction — delete this card if there were only two.' },
    ],
    decisions: 'Key decisions',
    decisionsList: [
      { title: 'Decision 1: what I chose', text: 'Why this beats the alternatives and what trade-off comes with it.' },
      { title: 'Decision 2: what I chose', text: 'What changed for the user and how it ties to the metrics.' },
    ],
    solution: 'Solution',
    solutionText: ['What we ended up with: key screens and flows, what changed and why.'],
    screens: [['Key screen 1', 'Caption: what is on the screen'], ['Key screen 2', 'Caption: what is on the screen']],
    reflection: 'Reflection',
    takeaways: [
      { title: 'Takeaway 1', text: 'What this project taught me, in a sentence or two.' },
      { title: 'Takeaway 2', text: 'What I would do differently or carry into the next project.' },
    ],
  },
}

function template(lang, { slug, title, company }) {
  const c = L[lang]
  const f = c.facts
  return {
    slug,
    status: c.status,
    title,
    company,
    year: '2026',
    role: c.role,
    tags: [],
    coverImage: '',
    summary: c.summary,
    heroSubtitle: c.subtitle,
    images: { cover: [] },
    facts: [
      { label: f[0], value: company },
      { label: f[1], value: c.role },
      { label: f[2], value: c.dash },
      { label: f[3], value: c.tools },
      { label: f[4], value: c.dash },
    ],
    /* Структура как в кейсах на rachelchen.tech:
       Обзор → Проблема → Исследование → Решения → Решение → Выводы */
    customSections: [
      { type: 'note', text: c.note },
      { title: c.overview, type: 'text', paragraphs: c.overviewText },
      {
        title: c.problem,
        type: 'twoColumn',
        items: [
          { title: c.business, list: c.businessList },
          { title: c.user, list: c.userList },
        ],
      },
      { title: c.exploration, type: 'cards', columns: 3, items: c.options },
      {
        title: c.decisions,
        type: 'cards',
        columns: 2,
        items: c.decisionsList,
      },
      { title: c.solution, type: 'text', paragraphs: c.solutionText },
      {
        type: 'screens',
        items: c.screens.map(([label, caption]) => ({ label, caption, size: '1400×900' })),
      },
      { title: c.reflection, type: 'takeaways', items: c.takeaways },
    ],
  }
}

const projects = [
  { slug: 'alma-tv', title: 'Alma TV', company: 'Alma TV' },
  { slug: 're-kassa', title: 'Re:Kassa', company: 'Re:Kassa' },
]

export default {
  // RU — подробные кейсы по STAR (caseStudies.star.ru.js); EN пока шаблон
  ru: [almaTv, reKassa],
  en: projects.map((p) => template('en', p)),
}
