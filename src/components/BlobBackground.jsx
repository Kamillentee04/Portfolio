import { useEffect, useRef } from 'react'
import './blobs.css'

/* Фоновые пятна следят за курсором, каждое со своей инерцией (ease).
   Пока курсора нет (тач, простой), они медленно дрейфуют сами.
   dx/dy — смещение от курсора, ax/ay — амплитуда дрейфа, sp — его скорость. */
const BLOBS = [
  { cls: 'blob-violet', ease: 0.07, dx: 0, dy: 0, ax: 70, ay: 50, sp: 0.00042 },
  { cls: 'blob-lime', ease: 0.035, dx: 240, dy: -140, ax: 90, ay: 70, sp: 0.00031 },
  { cls: 'blob-orchid', ease: 0.022, dx: -260, dy: 170, ax: 80, ay: 90, sp: 0.00026 },
]

const clamp = (v, max) => Math.min(Math.max(v, 0), max)

export default function BlobBackground() {
  const refs = useRef([])

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const target = { x: window.innerWidth * 0.62, y: window.innerHeight * 0.32 }
    const pos = BLOBS.map(() => ({ x: target.x, y: target.y }))
    let raf = 0
    let last = performance.now()

    const goal = (b, i, t) => ({
      x: clamp(target.x + b.dx + Math.sin(t * b.sp + i * 2) * b.ax, window.innerWidth),
      y: clamp(target.y + b.dy + Math.cos(t * b.sp * 1.3 + i) * b.ay, window.innerHeight),
    })

    const draw = (el, p) => {
      if (el) el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`
    }

    if (reduce) {
      BLOBS.forEach((b, i) => {
        pos[i] = goal(b, i, 0)
        draw(refs.current[i], pos[i])
      })
      return undefined
    }

    const frame = (now) => {
      const dt = Math.min(now - last, 100)
      last = now
      BLOBS.forEach((b, i) => {
        const g = goal(b, i, now)
        const k = 1 - Math.pow(1 - b.ease, dt / 16.67)
        pos[i].x += (g.x - pos[i].x) * k
        pos[i].y += (g.y - pos[i].y) * k
        draw(refs.current[i], pos[i])
      })
      raf = requestAnimationFrame(frame)
    }

    const onPointer = (e) => {
      target.x = e.clientX
      target.y = e.clientY
    }

    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('pointerdown', onPointer, { passive: true })
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [])

  return (
    <div className="blobs" aria-hidden="true">
      {BLOBS.map((b, i) => (
        <div key={b.cls} ref={(el) => { refs.current[i] = el }} className={`blob ${b.cls}`}>
          <span className="blob-shape" />
        </div>
      ))}
    </div>
  )
}
