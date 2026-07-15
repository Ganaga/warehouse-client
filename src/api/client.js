import { identity } from '../auth/identity'

export async function request(method, path, body) {
  const options = {
    method,
    headers: {
      'X-Keycloak-Id': identity.accountId,
      'Content-Type': 'application/json',
    },
  }
  if (body !== undefined) {
    options.body = JSON.stringify(body)
  }
  const res = await fetch(`/api${path}`, options)
  let data
  const text = await res.text()
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return { ok: res.ok, status: res.status, data }
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),

  uploadFile: async (path, file) => {
    const form = new FormData()
    form.append('file', file)
    const res = await fetch(`/api${path}`, {
      method: 'POST',
      headers: { 'X-Keycloak-Id': identity.accountId },
      body: form,
    })
    const text = await res.text()
    let data
    try { data = text ? JSON.parse(text) : null } catch { data = text }
    return { ok: res.ok, status: res.status, data }
  },
}
