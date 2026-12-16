import axios from 'axios'

// The access token lives only in memory. The refresh token is an httpOnly cookie the browser sends
// to /api/v1/auth/refresh/, so JavaScript never reads it.
let accessToken = null
let onAuthLost = () => {}

export const setAccessToken = (t) => { accessToken = t }
export const getAccessToken = () => accessToken
export const setOnAuthLost = (fn) => { onAuthLost = fn }

export const api = axios.create({ baseURL: '/api/v1', withCredentials: true })

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshing = null
export function refreshAccess() {
  if (!refreshing) {
    refreshing = axios
      .post('/api/v1/auth/refresh/', null, { withCredentials: true })
      .then((r) => { setAccessToken(r.data.access); return r.data })
      .finally(() => { refreshing = null })
  }
  return refreshing
}

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config
    const isAuthCall = original?.url?.startsWith('/auth/')
    if (error.response?.status === 401 && !original._retry && !isAuthCall) {
      original._retry = true
      try {
        await refreshAccess()
        return api(original)
      } catch {
        setAccessToken(null)
        onAuthLost()
      }
    }
    return Promise.reject(error)
  },
)

/** Turn an API error into { message, fields } for forms and toasts. */
export function parseError(error, fallback = 'Something went wrong. Check your connection and try again.') {
  const data = error?.response?.data
  if (!error?.response) return { message: 'Cannot reach the server. Check your connection and try again.', fields: {} }
  if (error.response.status === 429) return { message: 'Too many attempts. Wait a minute and try again.', fields: {} }
  const fields = {}
  if (data?.errors) for (const [k, v] of Object.entries(data.errors)) fields[k] = Array.isArray(v) ? v.join(' ') : String(v)
  return { message: data?.detail || fallback, fields }
}
