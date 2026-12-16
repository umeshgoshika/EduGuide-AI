import React, { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import { api } from '../../api.js'

const COLORS = ['#7c3aed', '#ec4899', '#06b6d4', '#f59e0b', '#10b981', '#6366f1', '#ef4444']

function HBars({ data, label = 'name' }) {
  const max = Math.max(1, ...data.map((d) => d.count))
  if (!data.length) return <div className="muted small">No data yet</div>
  return (
    <div className="hbars">
      {data.map((d, i) => (
        <div key={d[label]} className="hbar">
          <span className="hb-l ellipsis" title={d[label]}>{d[label]}</span>
          <div className="hb-t"><div style={{ width: `${(d.count / max) * 100}%`, background: COLORS[i % COLORS.length] }} /></div>
          <b>{d.count}</b>
        </div>
      ))}
    </div>
  )
}

export default function History() {
  const [an, setAn] = useState(null)
  const [users, setUsers] = useState([])
  const [rows, setRows] = useState([])
  const [uid, setUid] = useState('')
  const [q, setQ] = useState('')
  const [view, setView] = useState(null)
  const [detail, setDetail] = useState([])

  useEffect(() => {
    api.get('/api/admin/analytics').then(setAn)
    api.get('/api/admin/users').then(setUsers)
  }, [])
  useEffect(() => {
    const t = setTimeout(() => api.get(`/api/admin/history?q=${encodeURIComponent(q)}${uid ? '&user_id=' + uid : ''}`).then(setRows), 250)
    return () => clearTimeout(t)
  }, [q, uid])

  async function open(s) { setView(s); setDetail(await api.get('/api/admin/history/' + s.id)) }

  if (!an) return <div className="muted">Loading…</div>
  const maxDay = Math.max(1, ...an.per_day.map((d) => d.count))
  return (
    <>
      <h1 className="page-title">History Analysis</h1>
      <div className="grid-2">
        <div className="card">
          <h3>📅 Questions per day (last 14 days)</h3>
          <div className="vbars">
            {an.per_day.map((d) => (
              <div key={d.date} className="vbar" title={`${d.date}: ${d.count}`}>
                <span className="vb-n">{d.count || ''}</span>
                <div className="vb-b" style={{ height: `${(d.count / maxDay) * 100}%` }} />
                <span className="vb-l">{d.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card"><h3>🎯 What students ask about</h3><HBars data={an.intents} /></div>
        <div className="card"><h3>⚡ Model usage</h3><HBars data={an.models} /></div>
        <div className="card"><h3>🏆 Most active users</h3><HBars data={an.top_users} /></div>
      </div>
      <div className="card">
        <h3>🔥 Trending keywords</h3>
        <div className="cloud">{an.keywords.length ? an.keywords.map((k, i) => (
          <span key={k.word} className="kw" style={{ fontSize: `${0.8 + (k.count / an.keywords[0].count) * 0.9}rem`, background: COLORS[i % COLORS.length] + '22', color: COLORS[i % COLORS.length] }}>{k.word} <small>{k.count}</small></span>
        )) : <span className="muted small">No data yet</span>}</div>
      </div>

      <div className="card">
        <h3>💬 Conversation history</h3>
        <div className="input-row">
          <select value={uid} onChange={(e) => setUid(e.target.value)}>
            <option value="">All users</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <input placeholder="🔍 Search in conversations…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="table-wrap"><table>
          <thead><tr><th>Chat</th><th>User</th><th>Messages</th><th>Last activity</th><th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}><td className="ellipsis-cell">{r.title}</td><td><b>{r.user_name}</b><div className="muted small">{r.email}</div></td><td>{r.messages}</td><td className="small">{r.last_activity}</td>
                <td><button className="btn soft sm" onClick={() => open(r)}>View</button></td></tr>
            ))}
            {rows.length === 0 && <tr><td colSpan="5" className="muted center-td">No conversations found</td></tr>}
          </tbody>
        </table></div>
      </div>

      {view && (
        <div className="modal-bg" onClick={() => setView(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head"><div><b>{view.title}</b><div className="muted small">{view.user_name} • {view.email}</div></div><button className="icon-sm" onClick={() => setView(null)}>✕</button></div>
            <div className="modal-body">
              {detail.map((m, i) => (
                <div key={i} className={`msg ${m.role}`}>
                  <div className="m-av">{m.role === 'user' ? '🧑' : '🤖'}</div>
                  <div className="m-bubble">
                    {m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : <p>{m.content}</p>}
                    <div className="m-model">{m.role === 'user' ? `🏷 ${m.intent || ''}` : `⚡ ${m.model || ''}`} • {m.created_at}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
