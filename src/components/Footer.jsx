import { Link } from 'react-router-dom'
import { getContacts } from '../data/contacts.js'
import { useLang } from '../i18n/LanguageContext.jsx'
import './footer.css'

/* Одна строка ссылок, как внизу rachelchen.tech */
export default function Footer() {
  const { lang, t } = useLang()
  const contacts = getContacts(lang)
  const year = new Date().getFullYear()

  return (
    <footer className="footer">
      <div className="wrap footer-row">
        <a href={contacts.telegram} target="_blank" rel="noreferrer">{t('footer.telegram')}</a>
        <a href={contacts.telegramChannel} target="_blank" rel="noreferrer">{t('footer.telegramChannel')}</a>
        <a href={contacts.linkedin} target="_blank" rel="noreferrer">{t('footer.linkedin')}</a>
        <a href={contacts.resume} target="_blank" rel="noreferrer">{t('nav.resume')}</a>
        <Link to="/contact">{t('common.write')}</Link>
      </div>
      <div className="wrap footer-base">
        <p>© {year} {contacts.name}</p>
        <p>{t('footer.builtWith')}</p>
      </div>
    </footer>
  )
}
