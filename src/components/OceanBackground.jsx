import { useState } from 'react'
import { AsciiOcean } from '../ascii-sharks/react.tsx'
import './ocean.css'

/* ASCII-океан (ascii-sharks, MIT, drewdi) — фон всех страниц.
   Рыбки уплывают от курсора, клик поднимает брызги. */
const SHARKS_DESKTOP = [
  { kind: 'whale', size: 1.05 },
  { kind: 'greathammer', size: 0.95 },
  { kind: 'whale', size: 0.88 },
  { kind: 'thresher', size: 0.85 },
  { kind: 'hammerhead', size: 0.85 },
  { kind: 'tiger', size: 0.78 },
  { kind: 'hammerhead', size: 0.76 },
]
const SHARKS_MOBILE = SHARKS_DESKTOP.slice(0, 3)
const OPTIONS = { theme: 'violet', clearCentre: false }

export default function OceanBackground() {
  const [sharks] = useState(() => (window.innerWidth < 720 ? SHARKS_MOBILE : SHARKS_DESKTOP))

  return (
    <div className="ocean" aria-hidden="true">
      <AsciiOcean className="ocean-canvas" sharks={sharks} options={OPTIONS} />
    </div>
  )
}
