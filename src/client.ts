import { examples, payload, sampleLogin, type Role, type Session, type Details } from './access.ts'

// Preview mode holds only the fictional role and expiry in this browser tab.
// In API mode, errors never fall through to the sample login.
export const useApi = import.meta.env.MODE === 'api'
const key = 'kg.sample.v1'

async function api(path: string, data?: unknown) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  try {
    const response = await fetch('/api/' + path, {
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'same-origin',
      ...(data
        ? {
            method: 'POST',
            headers: { 'X-Kovai-Client': '1', 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          }
        : {}),
    })
    if (response.status === 401 && path === 'session') return null
    if (!response.ok) {
      const errors: Record<number, string> = {
        401: 'invalid',
        409: 'exists',
        422: 'malformed',
        429: 'limited',
      }
      throw Error(errors[response.status] || 'network')
    }
    return await response.json()
  } finally {
    clearTimeout(timer)
  }
}
export async function restore(): Promise<Session | null> {
  if (useApi) return api('session')
  try {
    const data = JSON.parse(sessionStorage.getItem(key) ?? 'null')
    if (data?.expires > Date.now() && (data.role === 'passenger' || data.role === 'conductor')) {
      const role: Role = data.role
      return sampleLogin(role, examples[role])
    }
    sessionStorage.removeItem(key)
  } catch {
    /* Storage may be unavailable. */
  }
  return null
}
export async function login(role: Role, fields: Details, register = false): Promise<Session> {
  if (useApi) return api(register ? 'register' : 'login', payload(role, fields))
  const profile = sampleLogin(role, fields)
  if (!profile || register) throw Error('invalid')
  try {
    sessionStorage.setItem(key, JSON.stringify({ role, expires: Date.now() + 8 * 3600_000 }))
  } catch {
    /* Memory only */
  }
  return profile
}
export async function logout() {
  if (useApi) return api('logout', {})
  try {
    sessionStorage.removeItem(key)
  } catch {
    /* Memory only */
  }
}
