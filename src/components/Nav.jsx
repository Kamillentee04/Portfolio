import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { getContacts } from '../data/contacts.js'
import { useLang } from '../i18n/LanguageContext.jsx'
import LangSwitch from './LangSwitch.jsx'
import './nav.css'

/* Имя сверху слева, язык сверху справа, вертикальное меню слева.
   На телефоне — тонкая верхняя панель с бургером. */
export default function Nav() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const { lang, t } = useLang()
  const contacts = getContacts(lang)

  useEffect(() => { setOpen(false) }, [pathname])

  /* Фон не скроллится под открытым меню */
  useEffect(() => {
    if (!open) return
    document.body.classList.add('is-locked')
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.classList.remove('is-locked')
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const close = () => setOpen(false)

  const links = [
    { to: '/', label: t('nav.cases'), active: pathname === '/' || pathname.startsWith('/case') },
    { to: '/fun', label: t('nav.fun'), active: pathname.startsWith('/fun') },
    { to: '/about', label: t('nav.about'), active: pathname === '/about' },
  ]

  return (
    <>
      <header className="nav">
        <Link to="/" className="nav-name" onClick={close}>{contacts.name}</Link>

        <div className="nav-top-right"><LangSwitch /></div>

        <div className="nav-mobile-controls">
          <LangSwitch compact />
          <button
            className={`nav-burger ${open ? 'is-open' : ''}`}
            aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((v) => !v)}
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </button>
        </div>
      </header>

      <nav className="rail" aria-label={t('nav.main')}>
        {links.map((l) => (
          <Link key={l.to} to={l.to} className={`rail-link ${l.active ? 'is-active' : ''}`} aria-current={l.active ? 'page' : undefined}>
            {l.label}
          </Link>
        ))}
        <a href={contacts.resume} target="_blank" rel="noreferrer" className="rail-link">{t('nav.resume')}</a>
        <Link to="/contact" className={`rail-link ${pathname === '/contact' ? 'is-active' : ''}`} aria-current={pathname === '/contact' ? 'page' : undefined}>{t('common.write')}</Link>
      </nav>

      <div className={`nav-scrim ${open ? 'is-visible' : ''}`} onClick={close} aria-hidden="true" />

      <nav id="mobile-menu" className={`nav-mobile ${open ? 'is-open' : ''}`} aria-label={t('nav.mobile')} aria-hidden={!open}>
        {links.map((l) => (
          <Link key={l.to} to={l.to} onClick={close}>{l.label}</Link>
        ))}
        <a href={contacts.resume} target="_blank" rel="noreferrer" onClick={close}>{t('nav.resume')}</a>
        <Link to="/contact" className="btn btn-primary nav-mobile-cta" onClick={close}>{t('common.write')}</Link>
      </nav>
    </>
  )
}
