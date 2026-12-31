export type Role = 'passenger' | 'conductor'
export type Details = { email: string; driver: string; conductor: string; password: string }
export type Field = keyof Details
export type Issue = 'required' | 'email' | 'format' | 'length'
export type Session = { role: Role; email?: string; driver?: string; conductor?: string; demo: boolean }
export const blank: Details = { email: '', driver: '', conductor: '', password: '' }
// Test fixtures only. No transport system is connected.
export const examples: Record<Role, Details> = {
  passenger: { ...blank, email: 'ride@example.com', password: 'KovaiRide95' },
  conductor: { ...blank, driver: 'D095', conductor: 'C095', password: 'TripDemo95' },
}
export function payload(role: Role, fields: Details) {
  const password = fields.password
  if (role === 'passenger') return { role, email: fields.email.trim().toLowerCase(), password }
  return {
    role,
    driver: fields.driver.trim().toUpperCase(),
    conductor: fields.conductor.trim().toUpperCase(),
    password,
  }
}
export function validate(role: Role, d: Details, register = false) {
  const errors: Partial<Record<Field, Issue>> = {}
  if (role === 'passenger') {
    if (!d.email.trim()) errors.email = 'required'
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim()) || d.email.length > 254)
      errors.email = 'email'
  } else
    for (const k of ['driver', 'conductor'] as const) {
      if (!d[k].trim()) errors[k] = 'required'
      else if (!/^[a-zA-Z0-9-]{1,24}$/.test(d[k].trim())) errors[k] = 'format'
    }
  if (!d.password.trim()) errors.password = 'required'
  else if (register && d.password.length < 10) errors.password = 'length'
  return errors
}
export function sampleLogin(role: Role, fields: Details): Session | null {
  const data = payload(role, fields)
  if (JSON.stringify(data) !== JSON.stringify(payload(role, examples[role]))) return null
  if (role === 'passenger') return { role, demo: true, email: data.email }
  return { role, demo: true, driver: data.driver, conductor: data.conductor }
}
