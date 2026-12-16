import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api.js'

export default function Dashboard() {
  const [s, setS] = useState(null)
  useEffect(() => { api.get('/api/admin/stats').then(setS).catch(() => {}) }, [])
  if (!s) return <div className="muted">Loading…</div>
  const cards = [
    ['👥', 'Total users', s.users, 'g1'], ['✅', 'Active users', s.active_users, 'g2'],
    ['💬', 'Chat sessions', s.chats, 'g3'], ['❓', 'Questions asked', s.questions, 'g4'],
    ['📄', 'Documents uploaded', s.documents, 'g5'], ['🎓', 'Courses in catalog', s.courses, 'g6'],
  ]
  return (
    <>
      <h1 className="page-title">Dashboard</h1>
      <div className="stat-grid">
        {cards.map(([i, l, v, c]) => (<div key={l} className={`stat ${c}`}><div className="s-ico">{i}</div><div><div className="s-val">{v}</div><div className="s-lbl">{l}</div></div></div>))}
      </div>
      <div className="card">
        <h3>AI status</h3>
        {s.ai_ready
          ? <div className="alert ok">✅ Gemini API key is configured. Chats use the model fallback chain.</div>
          : <div className="alert warn">⚠️ No API key configured – the chatbot is running in basic rule-based mode. <Link to="/admin/api">Add your Google AI Studio key →</Link></div>}
      </div>
      <div className="quick-links">
        <Link className="card link" to="/admin/api">🔌<b>API Integration</b><span className="muted small">API key, models & fallback order</span></Link>
        <Link className="card link" to="/admin/users">👥<b>User Management</b><span className="muted small">Enable, disable, reset, delete users</span></Link>
        <Link className="card link" to="/admin/history">📈<b>History Analysis</b><span className="muted small">Conversations, intents & trends</span></Link>
      </div>
    </>
  )
}
