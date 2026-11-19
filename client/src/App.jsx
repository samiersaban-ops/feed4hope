import { Routes, Route, Link } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { RequireAuth } from './auth.jsx'
import Home from './pages/Home.jsx'
import Register from './pages/Register.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import AddActivity from './pages/AddActivity.jsx'
import FeedingMap from './pages/FeedingMap.jsx'
import Donate from './pages/Donate.jsx'
import DonateComplete from './pages/DonateComplete.jsx'
import Admin from './pages/Admin.jsx'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="map" element={<FeedingMap />} />
        <Route path="donate" element={<Donate />} />
        <Route path="donate/complete" element={<DonateComplete />} />
        <Route path="register" element={<Register />} />
        <Route path="login" element={<Login />} />
        <Route path="dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="activities/new" element={<RequireAuth><AddActivity /></RequireAuth>} />
        <Route path="admin" element={<RequireAuth admin><Admin /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

function NotFound() {
  return (
    <section className="page narrow center">
      <h1>Page not found</h1>
      <p><Link to="/">Back to the home page</Link></p>
    </section>
  )
}
