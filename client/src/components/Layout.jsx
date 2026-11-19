import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import Logo from './Logo.jsx'

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/')
  }

  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand" aria-label="Feed4Hope home">
            <Logo size={38} />
          </Link>
          <nav className="nav" aria-label="Main">
            <NavLink to="/map">Feeding map</NavLink>
            {user ? (
              <>
                <NavLink to="/dashboard">My dashboard</NavLink>
                {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
                <button className="linklike" onClick={handleLogout}>Log out</button>
              </>
            ) : (
              <>
                <NavLink to="/login">Log in</NavLink>
                <NavLink to="/register">Register</NavLink>
              </>
            )}
            <NavLink to="/donate" className="cta">Donate</NavLink>
          </nav>
        </div>
        <div className="stripe" />
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">
        <div className="stripe" />
        <div className="footer-inner">
          <div>
            <Logo size={34} light />
            <p style={{ marginTop: '0.4rem' }}>Together we feed hope.</p>
          </div>
          <nav aria-label="Footer">
            <Link to="/map">Feeding map</Link>
            <Link to="/register">Register</Link>
            <Link to="/donate">Donate</Link>
          </nav>
        </div>
      </footer>
    </>
  )
}
