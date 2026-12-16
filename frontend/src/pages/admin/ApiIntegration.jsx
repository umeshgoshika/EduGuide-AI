import React, { useEffect, useState } from 'react'
import { api } from '../../api.js'

export default function ApiIntegration() {
  const [cfg, setCfg] = useState(null)
  const [key, setKey] = useState('')
  const [show, setShow] = useState(false)
  const [models, setModels] = useState([])
  const [temp, setTemp] = useState(0.7)
  const [newModel, setNewModel] = useState('')
  const [msg, setMsg] = useState(null)
  const [tests, setTests] = useState(null)
  const [testing, setTesting] = useState(false)

  const load = () => api.get('/api/admin/settings').then((c) => { setCfg(c); setModels(c.models); setTemp(c.temperature) })
  useEffect(() => { load() }, [])

  const move = (i, d) => { const m = [...models]; const j = i + d; if (j < 0 || j >= m.length) return; [m[i], m[j]] = [m[j], m[i]]; setModels(m) }
  const addModel = () => { const v = newModel.trim(); if (v && !models.includes(v)) setModels([...models, v]); setNewModel('') }

  async function save() {
    try {
      const body = { models, temperature: Number(temp) }
      if (key.trim()) body.api_key = key.trim()
      await api.put('/api/admin/settings', body)
      setKey(''); await load(); setMsg({ t: 'ok', m: 'Settings saved ✅' })
    } catch (e) { setMsg({ t: 'error', m: e.message }) }
  }
  async function clearKey() {
    if (!confirm('Remove the stored API key?')) return
    await api.put('/api/admin/settings', { api_key: '' }); await load(); setMsg({ t: 'ok', m: 'API key removed' })
  }
  async function test() {
    setTesting(true); setTests(null); setMsg(null)
    try { setTests(await api.post('/api/admin/test-api')) } catch (e) { setMsg({ t: 'error', m: e.message }) } finally { setTesting(false) }
  }

  if (!cfg) return <div className="muted">Loading…</div>
  return (
    <>
      <h1 className="page-title">API Integration</h1>
      <p className="muted">Connect Google AI Studio (Gemini / Gemma open models). If a model fails (quota, overload, unavailable), EduBot automatically tries the next one in the list.</p>
      {msg && <div className={`alert ${msg.t}`}>{msg.m}</div>}

      <div className="card">
        <h3>🔑 Google AI Studio API key</h3>
        <div className="row-gap">
          <span className={`pill ${cfg.has_key ? 'live' : 'off'}`}>{cfg.has_key ? `Configured (${cfg.key_source})` : 'Not configured'}</span>
          {cfg.has_key && <code>{cfg.api_key_masked}</code>}
        </div>
        <div className="input-row">
          <input type={show ? 'text' : 'password'} placeholder="Paste new key (AIza…)" value={key} onChange={(e) => setKey(e.target.value)} />
          <button className="btn soft" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
        </div>
        <p className="muted small">Get a free key at <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a>. Alternatively set the <code>GEMINI_API_KEY</code> environment variable.</p>
        {cfg.key_source === 'database' && <button className="btn danger sm" onClick={clearKey}>Remove stored key</button>}
      </div>

      <div className="card">
        <h3>🔁 Model priority & automatic fallback</h3>
        <p className="muted small">Top = tried first. Includes open Gemma models via AI Studio. Any valid model id from AI Studio can be added.</p>
        <ol className="model-list">
          {models.map((m, i) => (
            <li key={m}>
              <span className="rank">{i + 1}</span><code className="grow">{m}</code>
              {m.startsWith('gemma') && <span className="pill small open">open</span>}
              <button className="icon-sm" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button className="icon-sm" onClick={() => move(i, 1)} disabled={i === models.length - 1}>↓</button>
              <button className="icon-sm red" onClick={() => setModels(models.filter((x) => x !== m))}>✕</button>
            </li>
          ))}
        </ol>
        <div className="input-row">
          <input placeholder="Add model id e.g. gemini-1.5-flash" value={newModel} onChange={(e) => setNewModel(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addModel()} />
          <button className="btn soft" onClick={addModel}>Add</button>
          <button className="btn soft" onClick={() => setModels(cfg.default_models)}>Reset defaults</button>
        </div>
        <label className="range">Creativity (temperature): <b>{temp}</b>
          <input type="range" min="0" max="1.5" step="0.1" value={temp} onChange={(e) => setTemp(e.target.value)} />
        </label>
        <div className="row-gap">
          <button className="btn primary" onClick={save}>💾 Save settings</button>
          <button className="btn ghost" onClick={test} disabled={testing}>{testing ? 'Testing…' : '🧪 Test all models'}</button>
        </div>
      </div>

      {tests && (
        <div className="card">
          <h3>Test results</h3>
          <div className="table-wrap"><table>
            <thead><tr><th>Model</th><th>Status</th><th>Time</th><th>Details</th></tr></thead>
            <tbody>{tests.map((t) => (
              <tr key={t.model}><td><code>{t.model}</code></td><td>{t.ok ? <span className="pill live">Working</span> : <span className="pill off">Failed</span>}</td><td>{t.ms} ms</td><td className="small">{t.ok ? t.reply : t.error}</td></tr>
            ))}</tbody>
          </table></div>
        </div>
      )}
    </>
  )
}
