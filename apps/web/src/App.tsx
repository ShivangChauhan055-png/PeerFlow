import { useState } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router-dom'
import { CircleHelp, Moon, Settings2, Sun } from 'lucide-react'
import { useRoom } from './hooks/useRoom'
import { Room } from './pages/Room'
import { Home } from './pages/Home'
import { Settings } from './pages/Settings'
import { Help } from './pages/Help'
import { ErrorState } from './components/ErrorState'
function theme() {
  try {
    return localStorage.getItem('theme') === 'dark'
  } catch {
    return false
  }
}
export function App() {
  const { pathname } = useLocation()
  const r = useRoom(),
    [dark, set] = useState(theme)
  return (
    <div className={'shell ' + (dark ? 'dark' : '')}>
      <header>
        <nav>
          <Link className="brand" to="/">
            <img src="/flow.svg" alt="" />
            PeerFlow
          </Link>
          <div className="row">
            <span className="status">
              <i className={r.connected ? 'online' : ''} />
              {r.connected ? 'Online' : 'Connecting'}
            </span>
            <Link aria-label="Help" to="/help">
              <CircleHelp />
            </Link>
            <Link aria-label="Settings" to="/settings">
              <Settings2 />
            </Link>
            <button
              aria-label="Toggle theme"
              onClick={() => {
                try {
                  localStorage.setItem('theme', dark ? 'light' : 'dark')
                } catch {
                  /* Ephemeral theme. */
                }
                set(!dark)
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </nav>
      </header>
      <main>
        <ErrorState />
        {(pathname === '/settings' || pathname === '/help') && (
          <Link className="back" to={r.secret ? '/join' : '/'}>
            ← {r.auth ? 'Back to room' : 'Home'}
          </Link>
        )}
        {!r.auth && r.records.some((j) => j.saved) && pathname !== '/settings' && (
          <Link className="back" to="/settings">
            View temporary downloads →
          </Link>
        )}
        <Routes>
          <Route path="/help" element={<Help />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/join" element={r.auth ? <Room /> : <Home join />} />
          <Route path="*" element={r.auth ? <Room /> : <Home />} />
        </Routes>
      </main>
    </div>
  )
}
