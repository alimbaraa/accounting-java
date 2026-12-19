import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/auth-context'
import { useLanguage } from '../i18n/language-context'
import { ErrorBoundary } from './ErrorBoundary'
import { Icon } from './Icon'

// The frame around every logged-in page: the top bar, and <Outlet /> for the page itself.
export default function Layout() {
  const { session, logout } = useAuth()
  const { lang, setLang } = useLanguage()
  const location = useLocation()

  return (
    <div className="app">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="topbar no-print">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            ₾
          </span>
          Accounting
        </Link>
        <nav className="nav" aria-label="Main">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/accounts">Accounts</NavLink>
          <NavLink to="/journal">Journal</NavLink>
          <NavLink to="/reports">Reports</NavLink>
        </nav>
        <div className="topbar-right">
          <div className="segmented" role="group" aria-label="Language of account names">
            <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')} title="English names">
              EN
            </button>
            <button type="button" aria-pressed={lang === 'ka'} onClick={() => setLang('ka')} title="ქართული სახელები">
              <span lang="ka">ქა</span>
            </button>
          </div>
          <span className="user-email" title={session?.email}>
            {session?.email}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => logout()}>
            <Icon name="logout" size={14} /> Log out
          </button>
        </div>
      </header>
      <main id="main" className="content">
        {/* key: a crash on one page is forgotten when you go to another */}
        <ErrorBoundary key={location.pathname}>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  )
}
