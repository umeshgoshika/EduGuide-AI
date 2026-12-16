import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, auth } from '../api.js'

export default function AuthPage({ mode }) {
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', email: '', password: '', username: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const titles = {
    login: ['Welcome back 👋', 'Sign in to continue your learning journey'],
    signup: ['Create your account 🚀', 'Join EduBot and get personalised guidance'],
    admin: ['Admin Console 🛡️', 'Restricted area – administrators only'],
  }

  async function submit(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      let res
      if (mode === 'login') res = await api.post('/api/auth/login', { email: f.email, password: f.password })
      else if (mode === 'signup') res = await api.post('/api/auth/signup', { name: f.name, email: f.email, password: f.password })
      else res = await api.post('/api/auth/admin-login', { username: f.username, password: f.password })
      auth.set(res)
      nav(res.user.role === 'admin' ? '/admin' : '/chat')
    } catch (e2) { setErr(e2.message) } finally { setBusy(false) }
  }

  return (
    <div className={`auth-wrap ${mode === 'admin' ? 'admin-theme' : ''}`}>
      <div className="blob b1" /><div className="blob b2" />
      <div className="auth-card">
        <Link to="/" className="brand center"><span className="logo">🎓</span> EduBot</Link>
        <h2>{titles[mode][0]}</h2>
        <p className="muted">{titles[mode][1]}</p>
        <form onSubmit={submit}>
          {mode === 'signup' && (<label>Full name<input required value={f.name} onChange={set('name')} placeholder="Ananya Sharma" /></label>)}
          {mode === 'admin'
            ? (<label>Username<input required value={f.username} onChange={set('username')} placeholder="Admin" autoComplete="username" /></label>)
            : (<label>Email<input required type="email" value={f.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" /></label>)}
          <label>Password<input required type="password" minLength={mode === 'signup' ? 6 : 1} value={f.password} onChange={set('password')} placeholder="••••••••" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>
          {err && <div className="alert error">{err}</div>}
          <button className="btn primary block" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}</button>
        </form>
        <div className="auth-links">
          {mode === 'login' && <span>New here? <Link to="/signup">Create an account</Link></span>}
          {mode === 'signup' && <span>Already registered? <Link to="/login">Sign in</Link></span>}
          {mode !== 'admin' ? <Link to="/admin/login" className="muted small">Admin login</Link> : <Link to="/login" className="muted small">← Student login</Link>}
        </div>
      </div>
    </div>
  )
}
