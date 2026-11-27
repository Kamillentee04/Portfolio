import { useLang } from '../i18n/LanguageContext.jsx'
import { AsciiOcean } from '../ascii-sharks/react.tsx'
import './aquarium.css'

/* ASCII-океан на движке ascii-sharks (MIT, drewdi): стаи рыб, акулы,
   курсор — хищник, клик поднимает брызги. Тема «violet» — под палитру сайта. */
const SHARKS = [
  { kind: 'whale', size: 1 },
  { kind: 'greathammer', size: 0.9 },
  { kind: 'tiger', size: 0.8 },
  { kind: 'thresher', size: 0.72 },
]
const OPTIONS = { theme: 'violet', contain: true, clearCentre: false }

export default function SharkPool() {
  const { t } = useLang()

  return (
    <div className="aqua">
      <div className="aqua-stage" role="img" aria-label={t('room.aria')}>
        <AsciiOcean className="aqua-canvas" sharks={SHARKS} options={OPTIONS} />
        <span className="aqua-orb aqua-orb-1" aria-hidden="true" />
        <span className="aqua-orb aqua-orb-2" aria-hidden="true" />
        <span className="aqua-orb aqua-orb-3" aria-hidden="true" />
        <span className="aqua-gloss" aria-hidden="true" />
      </div>
      <p className="aqua-hint">{t('room.hint')}</p>
    </div>
  )
}
