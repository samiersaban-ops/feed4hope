import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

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
          <Link to="/" className="brand">Feed<span>4</span>Hope</Link>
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
      </header>
      <main>
        <Outlet />
      </main>
      <footer className="footer">Feed4Hope · Together we feed hope</footer>
    </>
  )
}
