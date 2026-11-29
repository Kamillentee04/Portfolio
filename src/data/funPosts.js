// Записи блога «Веселье».
// Чтобы добавить запись, скопируйте объект в ОБА массива (ru и en)
// с одинаковым id и в том же порядке — меняются только тексты.
//
//   id        — уникальный идентификатор
//   category  — hackathon | code | design | interesting (для фильтров)
//   title     — заголовок записи
//   subtitle  — подпись под заголовком (результат, место, технологии…)
//   ratio     — пропорции обложки: '4/5', '1/1', '16/10', '3/4' и т. д.
//   tone      — цвет заглушки: lavender | mint | peach | sky | lilac | sand
//   image     — путь к обложке, например '/fun/hack-1.jpg' (необязательно)
//   href      — ссылка на запись или проект (необязательно)
//   soon      — true, пока запись — заглушка; удалите, когда заполните
//   facts     — паспорт записи: [{ label, value }]
//   sections  — главы мини-истории. Каждая глава:
//                 { title, paragraphs: [...],
//                   quote:  { text, by }              — цитата крупным шрифтом (необязательно)
//                   photos: [{ src, caption, ratio }] — 1–3 фото в ряд (необязательно) }
//               Главы можно удалять, добавлять и переставлять — нумерация пересчитается сама.
//
// Фото кладите в public/fun/.

export const FUN_CATEGORIES = ['all', 'hackathon', 'code', 'design', 'interesting']

export const TONES = {
  lavender: '#2A2358',
  mint: '#16382F',
  peach: '#3B2531',
  sky: '#1C2D50',
  lilac: '#3A2456',
  sand: '#33311F',
}

const ru = [
  {
    id: 'decentrathon',
    category: 'hackathon',
    title: 'Хакатон Decentrathon 5.0',
    subtitle: 'Хакатон',
    ratio: '4/5', tone: 'lavender', image: '', href: '', soon: true,
    intro: 'Мини-история о том, как прошёл хакатон: заменила текст в каждой главе — и страница готова.',
    facts: [
      { label: 'Событие', value: 'Decentrathon 5.0' },
      { label: 'Роль', value: '—' },
      { label: 'Команда', value: '—' },
      { label: 'Результат', value: '—' },
    ],
    sections: [
      {
        title: 'Как всё началось',
        paragraphs: [
          'Одной-двумя фразами: что за хакатон, кто организатор, как я о нём узнала и почему решила участвовать.',
        ],
      },
      {
        title: 'Задача и команда',
        paragraphs: [
          'Какую задачу поставили перед участниками и какой продукт нужно было сделать за время хакатона.',
          'Кто был в команде и кто за что отвечал.',
        ],
        photos: [
          { src: '', caption: 'Фото: команда', ratio: '4/3' },
        ],
      },
      {
        title: 'Что мы сделали',
        paragraphs: [
          'Идея, решение и ключевые экраны. Здесь же — ссылка на демо или репозиторий.',
        ],
        photos: [
          { src: '', caption: 'Скриншот 1', ratio: '4/3' },
          { src: '', caption: 'Скриншот 2', ratio: '4/3' },
        ],
      },
      {
        title: 'Закулисье',
        paragraphs: [
          'Самый живой момент: ночь перед питчем, сломавшаяся демка, неожиданная идея. Здесь можно шутить.',
        ],
        quote: { text: 'Любимая фраза команды или жюри', by: 'Кто это сказал' },
      },
      {
        title: 'Итоги',
        paragraphs: [
          'Результат, впечатления и что я вынесла из хакатона.',
        ],
      },
    ],
  },
  {
    id: 'hired-valley',
    category: 'interesting',
    title: 'Стажировка в Hired Valley',
    subtitle: 'Дизайнер-инженер',
    ratio: '16/10', tone: 'mint', image: '', href: '', soon: true,
    intro: 'Мини-история о стажировке: заменила текст в каждой главе — и страница готова.',
    facts: [
      { label: 'Компания', value: 'Hired Valley' },
      { label: 'Роль', value: 'Дизайнер-инженер' },
      { label: 'Формат', value: 'Стажировка' },
      { label: 'Период', value: '—' },
    ],
    sections: [
      {
        title: 'Как я туда попала',
        paragraphs: [
          'Чем занимается компания и как я оказалась на стажировке.',
        ],
      },
      {
        title: 'Чем я занималась',
        paragraphs: [
          'Основные задачи: дизайн, прототипы, работа с кодом и разработчиками. Инструменты — Figma, код и всё, чем пользовалась.',
        ],
        photos: [
          { src: '', caption: 'Скриншот работы', ratio: '4/3' },
          { src: '', caption: 'Скриншот работы', ratio: '4/3' },
        ],
      },
      {
        title: 'Закулисье',
        paragraphs: [
          'Что запомнилось больше всего: забавный случай, первый мерж, разговор, который всё поменял.',
        ],
        quote: { text: 'Любимая фраза с работы', by: 'Кто это сказал' },
      },
      {
        title: 'Чему научилась',
        paragraphs: [
          'Главные выводы и навыки, которые прокачала на стажировке.',
        ],
      },
    ],
  },
]

const en = [
  {
    id: 'decentrathon',
    category: 'hackathon',
    title: 'Decentrathon 5.0 hackathon',
    subtitle: 'Hackathon',
    ratio: '4/5', tone: 'lavender', image: '', href: '', soon: true,
    intro: 'A mini-story about how the hackathon went: replace the text in each chapter and the page is ready.',
    facts: [
      { label: 'Event', value: 'Decentrathon 5.0' },
      { label: 'Role', value: '—' },
      { label: 'Team', value: '—' },
      { label: 'Result', value: '—' },
    ],
    sections: [
      {
        title: 'How it started',
        paragraphs: [
          'A sentence or two: what the hackathon was, who ran it, how I heard about it and why I joined.',
        ],
      },
      {
        title: 'The challenge and the team',
        paragraphs: [
          'What participants were asked to solve and what product had to be built during the event.',
          'Who was on the team and who owned what.',
        ],
        photos: [
          { src: '', caption: 'Photo: the team', ratio: '4/3' },
        ],
      },
      {
        title: 'What we built',
        paragraphs: [
          'The idea, the solution and the key screens. A demo or repo link goes here too.',
        ],
        photos: [
          { src: '', caption: 'Screenshot 1', ratio: '4/3' },
          { src: '', caption: 'Screenshot 2', ratio: '4/3' },
        ],
      },
      {
        title: 'Behind the scenes',
        paragraphs: [
          'The liveliest moment: the night before the pitch, a broken demo, a sudden idea. Feel free to joke here.',
        ],
        quote: { text: 'A favourite line from the team or the jury', by: 'Who said it' },
      },
      {
        title: 'Outcome',
        paragraphs: [
          'The result, the impressions and what I took away from the hackathon.',
        ],
      },
    ],
  },
  {
    id: 'hired-valley',
    category: 'interesting',
    title: 'Internship at Hired Valley',
    subtitle: 'Design engineer',
    ratio: '16/10', tone: 'mint', image: '', href: '', soon: true,
    intro: 'A mini-story about the internship: replace the text in each chapter and the page is ready.',
    facts: [
      { label: 'Company', value: 'Hired Valley' },
      { label: 'Role', value: 'Design engineer' },
      { label: 'Format', value: 'Internship' },
      { label: 'Period', value: '—' },
    ],
    sections: [
      {
        title: 'How I got there',
        paragraphs: [
          'What the company does and how I ended up interning there.',
        ],
      },
      {
        title: 'What I worked on',
        paragraphs: [
          'Main tasks: design, prototypes, working with code and developers. Tools — Figma, code and everything else I used.',
        ],
        photos: [
          { src: '', caption: 'Work screenshot', ratio: '4/3' },
          { src: '', caption: 'Work screenshot', ratio: '4/3' },
        ],
      },
      {
        title: 'Behind the scenes',
        paragraphs: [
          'What stuck with me most: a funny moment, my first merge, a conversation that changed things.',
        ],
        quote: { text: 'A favourite line from work', by: 'Who said it' },
      },
      {
        title: 'What I learned',
        paragraphs: [
          'Key takeaways and the skills I grew during the internship.',
        ],
      },
    ],
  },
]

const byLang = { ru, en }

export function getFunPosts(lang = 'ru') {
  return byLang[lang] || ru
}
