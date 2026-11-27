import { useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Nav from './components/Nav.jsx'
import Footer from './components/Footer.jsx'
import BlobBackground from './components/BlobBackground.jsx'
import { useLang } from './i18n/LanguageContext.jsx'
import Home from './pages/Home.jsx'
import About from './pages/About.jsx'
import Contact from './pages/Contact.jsx'
import FunPost from './pages/FunPost.jsx'
import Projects from './pages/Projects.jsx'
import Fun from './pages/Fun.jsx'
import CaseStudy from './pages/CaseStudy.jsx'
import NotFound from './pages/NotFound.jsx'

/* При переходе на новую страницу возвращаемся наверх,
   но якорные ссылки (#work) продолжают работать. */
function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname, hash])

  return null
}

export default function App() {
  const { t } = useLang()

  return (
    <>
      <BlobBackground />
      <a href="#main" className="skip-link">{t('common.skipToContent')}</a>
      <Nav />
      <main id="main">
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cases" element={<Projects />} />
          <Route path="/fun" element={<Fun />} />
          <Route path="/fun/:id" element={<FunPost />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/case/:slug" element={<CaseStudy />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </>
  )
}
