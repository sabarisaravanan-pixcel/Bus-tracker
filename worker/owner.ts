// The private host authenticates the request before it reaches this Worker.
// Certain clients supply only a verified email. Never accept a body/query
// parameter as identity, and never store or expose a raw email in the fleet.
export async function fleetOwner(request: Request): Promise<string | null> {
  const user = request.headers.get('oai-authenticated-user-id')?.trim()
  if (user) return user
  const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase()
  if (!email || !email.includes('@')) return null
  const id = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('kg:private-fleet:' + email))
  return 'mail-' + Array.from(new Uint8Array(id), (n) => n.toString(16).padStart(2, '0')).join('')
}
