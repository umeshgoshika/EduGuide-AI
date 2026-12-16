import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { api, auth } from '../../api.js'

const QUICK = [
  { icon: '🎯', t: 'Recommend courses based on my uploaded profile' },
  { icon: '🧭', t: 'Which career suits someone who loves AI and web development?' },
  { icon: '🗺️', t: 'Create a 6-month learning roadmap to become a data analyst' },
  { icon: '💰', t: 'What scholarships should a computer science student look for?' },
  { icon: '📚', t: 'Give me a weekly study plan for exams with 2 hours per day' },
  { icon: '🧩', t: 'What skill gaps do I have for an ML engineer role?' },
]
const SAMPLES = [
  ['student_profile.txt', '👩‍🎓 Student profile'],
  ['transcript.csv', '📊 Transcript'],
  ['interests_and_goals.json', '🎯 Interests & goals'],
  ['course_catalog_reference.csv', '📚 Catalog reference'],
]

export default function Chat() {
  const nav = useNavigate()
  const user = auth.get().user
  const [sessions, setSessions] = useState([])
  const [active, setActive] = useState(null)
  const [messages, setMessages] = useState([])
  const [docs, setDocs] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [side, setSide] = useState(false)
  const [toast, setToast] = useState('')
  const endRef = useRef(null)
  const fileRef = useRef(null)

  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 3500) }

  useEffect(() => {
    api.get('/api/chat/sessions').then(setSessions).catch(() => {})
    api.get('/api/docs').then(setDocs).catch(() => {})
  }, [])
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])

  async function openSession(id) {
    setActive(id); setSide(false)
    setMessages(await api.get(`/api/chat/sessions/${id}/messages`))
  }
  function newChat() { setActive(null); setMessages([]); setSide(false) }
  async function removeSession(e, id) {
    e.stopPropagation()
    await api.del(`/api/chat/sessions/${id}`)
    setSessions((s) => s.filter((x) => x.id !== id))
    if (active === id) newChat()
  }

  async function send(text) {
    const content = (text ?? input).trim()
    if (!content || loading) return
    setInput('')
    setLoading(true)
    setMessages((m) => [...m, { role: 'user', content, id: 'tmp' + Date.now() }])
    try {
      let sid = active
      if (!sid) {
        const s = await api.post('/api/chat/sessions')
        sid = s.id; setActive(sid); setSessions((x) => [s, ...x])
      }
      const r = await api.post(`/api/chat/sessions/${sid}/message`, { content })
      setMessages((m) => [...m, r.message])
      setSessions((x) => x.map((s) => (s.id === sid ? { ...s, title: r.title } : s)))
    } catch (e) {
      setMessages((m) => [...m, { role: 'assistant', content: '⚠️ ' + e.message, id: 'err' + Date.now() }])
    } finally { setLoading(false) }
  }

  async function upload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      await api.upload('/api/docs', file)
      setDocs(await api.get('/api/docs'))
      flash(`✅ ${file.name} uploaded – EduBot will use it`)
    } catch (err) { flash('❌ ' + err.message) } finally { setUploading(false); e.target.value = '' }
  }
  async function removeDoc(id) { await api.del(`/api/docs/${id}`); setDocs((d) => d.filter((x) => x.id !== id)) }
  function logout() { auth.clear(); nav('/') }

  return (
    <div className="chat-app">
      <aside className={`chat-side ${side ? 'open' : ''}`}>
        <div className="side-top">
          <div className="brand"><span className="logo">🎓</span> EduBot</div>
          <button className="btn primary block" onClick={newChat}>＋ New chat</button>
        </div>
        <div className="side-scroll">
          <div className="side-title">Recent chats</div>
          {sessions.length === 0 && <div className="muted small pad">No chats yet</div>}
          {sessions.map((s) => (
            <div key={s.id} className={`sess ${active === s.id ? 'on' : ''}`} onClick={() => openSession(s.id)}>
              <span className="ellipsis">💬 {s.title}</span>
              <button title="Delete" onClick={(e) => removeSession(e, s.id)}>✕</button>
            </div>
          ))}

          <div className="side-title">My documents</div>
          {docs.map((d) => (
            <div key={d.id} className="doc"><span className="ellipsis">📄 {d.filename}</span><button onClick={() => removeDoc(d.id)}>✕</button></div>
          ))}
          <input ref={fileRef} type="file" hidden accept=".txt,.csv,.json,.md,.pdf" onChange={upload} />
          <button className="btn soft block" onClick={() => fileRef.current.click()} disabled={uploading}>{uploading ? 'Uploading…' : '⬆ Upload file'}</button>

          <div className="side-title">Sample files</div>
          {SAMPLES.map(([f, l]) => (<a key={f} className="sample" href={`/samples/${f}`} download>{l} <small>↓</small></a>))}
        </div>
        <div className="side-bottom">
          <div className="avatar">{user.name[0]?.toUpperCase()}</div>
          <div className="ellipsis grow"><b>{user.name}</b><div className="muted small ellipsis">{user.email}</div></div>
          <button className="btn ghost sm" onClick={logout}>Logout</button>
        </div>
      </aside>
      {side && <div className="scrim" onClick={() => setSide(false)} />}

      <main className="chat-main">
        <div className="chat-head">
          <button className="menu" onClick={() => setSide(true)}>☰</button>
          <div><b>AI Educational Counselor</b><div className="muted small">Courses • Careers • Study guidance</div></div>
          <span className="pill live">● Online</span>
        </div>

        <div className="chat-body">
          {messages.length === 0 && (
            <div className="welcome">
              <div className="w-emoji">🎓</div>
              <h2>Hi {user.name.split(' ')[0]}, how can I help you today?</h2>
              <p className="muted">Ask about courses, careers, admissions or study plans. Upload your profile for personalised advice.</p>
              <div className="quick">
                {QUICK.map((q) => (<button key={q.t} className="chip" onClick={() => send(q.t)}><span>{q.icon}</span>{q.t}</button>))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={m.id ?? i} className={`msg ${m.role}`}>
              <div className="m-av">{m.role === 'user' ? user.name[0]?.toUpperCase() : '🤖'}</div>
              <div className="m-bubble">
                {m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : <p>{m.content}</p>}
                {m.role === 'assistant' && m.model && <div className="m-model">⚡ {m.model}</div>}
              </div>
            </div>
          ))}
          {loading && (
            <div className="msg assistant"><div className="m-av">🤖</div><div className="m-bubble"><div className="typing"><i /><i /><i /></div></div></div>
          )}
          <div ref={endRef} />
        </div>

        <form className="composer" onSubmit={(e) => { e.preventDefault(); send() }}>
          <button type="button" className="icon-btn" title="Upload file" onClick={() => fileRef.current.click()}>📎</button>
          <textarea rows={1} value={input} placeholder="Ask EduBot anything about courses or careers…"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
          <button className="send" disabled={loading || !input.trim()}>➤</button>
        </form>
      </main>
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
