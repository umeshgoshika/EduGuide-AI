import React, { useEffect, useState } from 'react'
import { api } from '../../api.js'

export default function Users() {
  const [users, setUsers] = useState([])
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState('')
  const load = () => api.get('/api/admin/users?q=' + encodeURIComponent(q)).then(setUsers).catch((e) => setMsg(e.message))
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [q])

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 3000) }
  async function toggle(u) { await api.patch(`/api/admin/users/${u.id}`, { active: !u.active }); flash(u.active ? 'User disabled' : 'User enabled'); load() }
  async function reset(u) {
    const p = prompt(`New password for ${u.name} (min 6 chars):`)
    if (!p) return
    try { await api.patch(`/api/admin/users/${u.id}`, { password: p }); flash('Password updated') } catch (e) { flash(e.message) }
  }
  async function del(u) {
    if (!confirm(`Delete ${u.name} and ALL their chats and documents?`)) return
    await api.del(`/api/admin/users/${u.id}`); flash('User deleted'); load()
  }

  return (
    <>
      <h1 className="page-title">User Management</h1>
      {msg && <div className="alert ok">{msg}</div>}
      <div className="card">
        <div className="input-row"><input placeholder="🔍 Search by name or email…" value={q} onChange={(e) => setQ(e.target.value)} /><span className="pill">{users.length} users</span></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>User</th><th>Joined</th><th>Chats</th><th>Questions</th><th>Docs</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td><div className="u-cell"><div className="avatar">{u.name[0]?.toUpperCase()}</div><div><b>{u.name}</b><div className="muted small">{u.email}</div></div></div></td>
                  <td className="small">{u.created_at?.slice(0, 10)}</td><td>{u.chats}</td><td>{u.messages}</td><td>{u.docs}</td>
                  <td>{u.active ? <span className="pill live">Active</span> : <span className="pill off">Disabled</span>}</td>
                  <td><div className="actions">
                    <button className="btn soft sm" onClick={() => toggle(u)}>{u.active ? 'Disable' : 'Enable'}</button>
                    <button className="btn soft sm" onClick={() => reset(u)}>Reset pwd</button>
                    <button className="btn danger sm" onClick={() => del(u)}>Delete</button>
                  </div></td>
                </tr>
              ))}
              {users.length === 0 && <tr><td colSpan="7" className="muted center-td">No users found</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
