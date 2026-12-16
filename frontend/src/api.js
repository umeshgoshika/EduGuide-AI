const BASE = import.meta.env.VITE_API_URL || ''

export const auth = {
  get: () => { try { return JSON.parse(localStorage.getItem('edubot_auth')) } catch { return null } },
  set: (v) => localStorage.setItem('edubot_auth', JSON.stringify(v)),
  clear: () => localStorage.removeItem('edubot_auth'),
}

async function request(path, { method = 'GET', body, form } = {}) {
  const headers = {}
  const a = auth.get()
  if (a?.token) headers.Authorization = `Bearer ${a.token}`
  let payload
  if (form) payload = form
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
  const res = await fetch(BASE + path, { method, headers, body: payload })
  let data = null
  try { data = await res.json() } catch { /* empty */ }
  if (!res.ok) {
    if (res.status === 401 && a) { auth.clear(); window.location.href = a.user?.role === 'admin' ? '/admin/login' : '/login' }
    const detail = data?.detail
    throw new Error(typeof detail === 'string' ? detail : Array.isArray(detail) ? detail[0]?.msg : 'Request failed')
  }
  return data
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body: body ?? {} }),
  put: (p, body) => request(p, { method: 'PUT', body }),
  patch: (p, body) => request(p, { method: 'PATCH', body }),
  del: (p) => request(p, { method: 'DELETE' }),
  upload: (p, file) => { const f = new FormData(); f.append('file', file); return request(p, { method: 'POST', form: f }) },
}
