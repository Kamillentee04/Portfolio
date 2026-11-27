import './marquee.css'

/* Бегущая строка: две одинаковые группы, трек сдвигается ровно на половину */
export default function Marquee({ items }) {
  const group = items.map((item) => <span key={item} className="marquee-item">{item}</span>)
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        <div className="marquee-group">{group}</div>
        <div className="marquee-group">{group}</div>
      </div>
    </div>
  )
}
