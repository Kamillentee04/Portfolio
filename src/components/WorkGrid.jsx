import { Link } from 'react-router-dom'
import './workGrid.css'

const RATIOS = ['4 / 3', '1 / 1', '5 / 4']

/* Нет обложки — цветная плитка с названием, как у Rachel Chen */
function Media({ item, i }) {
  if (item.cover) return <img src={item.cover} alt="" loading="lazy" className="wg-img" />
  return (
    <div className={`wg-tile wg-tile-${i % 3}`} style={{ aspectRatio: RATIOS[i % 3] }}>
      <span>{item.name}</span>
    </div>
  )
}

function Item({ item, i }) {
  const meta = [item.kind, item.year].filter(Boolean).join(' ')
  const body = (
    <>
      <div className="wg-media"><Media item={item} i={i} /></div>
      <p className="wg-cap">
        <b>{item.name}</b>
        {meta && (<><span className="wg-sep">/</span><span>{meta}</span></>)}
      </p>
    </>
  )
  const style = { order: i }
  if (!item.to) return <div className="wg-item" style={style}>{body}</div>
  if (/^https?:/.test(item.to)) {
    return <a className="wg-item wg-link" href={item.to} target="_blank" rel="noreferrer" style={style}>{body}</a>
  }
  return <Link className="wg-item wg-link" to={item.to} style={style}>{body}</Link>
}

/* Две колонки: чётные слева, нечётные справа. На телефоне — одна, в исходном порядке. */
export default function WorkGrid({ items }) {
  const indexed = items.map((item, i) => ({ item, i }))
  return (
    <div className="wg">
      {[0, 1].map((col) => (
        <div key={col} className="wg-col">
          {indexed.filter(({ i }) => i % 2 === col).map(({ item, i }) => (
            <Item key={item.key} item={item} i={i} />
          ))}
        </div>
      ))}
    </div>
  )
}
