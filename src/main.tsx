import { lazy, StrictMode, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource-variable/plus-jakarta-sans'
import './base.css'

const Landing = lazy(() => import('./versions/b'))
const Portfolio = lazy(() => import('./portfolio/Portfolio'))

/** Thin strip on every page: says it's a demo, and links its two parts. */
const PARTS = [['/', 'Website'], ['/portofolio', 'Portofolio']]
function DemoBar() {
  const { pathname, hash } = useLocation()
  useEffect(() => { if (!hash) window.scrollTo(0, 0) }, [pathname, hash])
  return (
    <nav className="demobar" aria-label="Navigasi demo">
      <span>Demo, data contoh</span>
      <span>
        {PARTS.map(([to, name]) => <Link key={to} to={to} aria-current={pathname === to ? 'page' : undefined}>{name}</Link>)}
      </span>
    </nav>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <DemoBar />
      <Suspense fallback={<p className="loading" role="status">Memuat…</p>}>
        <Routes>
          <Route path="/portofolio" element={<Portfolio />} />
          <Route path="*" element={<Landing />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
)
