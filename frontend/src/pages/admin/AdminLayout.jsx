import React, { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { auth } from '../../api.js'

const links = [
  ['/admin', '📊', 'Dashboard', true],
  ['/admin/api', '🔌', 'API Integration'],
  ['/admin/users', '👥', 'User Management'],
  ['/admin/history', '📈', 'History Analysis'],
]

export default function AdminLayout() {
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  return (
    <div className="admin-app">
      <aside className={`admin-side ${open ? 'open' : ''}`}>
        <div className="brand"><span className="logo">🛡️</span> EduBot Admin</div>
        <nav>
          {links.map(([to, i, l, end]) => (
            <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)} className={({ isActive }) => (isActive ? 'on' : '')}>
              <span>{i}</span>{l}
            </NavLink>
          ))}
        </nav>
        <button className="btn ghost block logout" onClick={() => { auth.clear(); nav('/admin/login') }}>⎋ Logout</button>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <div className="admin-main">
        <div className="admin-top">
          <button className="menu" onClick={() => setOpen(true)}>☰</button>
          <b>Administrator Console</b>
          <span className="pill live">● Admin</span>
        </div>
        <div className="admin-content"><Outlet /></div>
      </div>
    </div>
  )
}
