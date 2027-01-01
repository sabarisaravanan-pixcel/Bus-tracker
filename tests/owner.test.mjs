import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fleetOwner } from '../worker/owner.ts'
test('hosted fleet recognizes both forms of trusted host identity without storing clear email', async () => {
  const identity = (headers) =>
    fleetOwner(new Request('https://demo.invalid/api/fleet?owner=untrusted', { headers }))
  const email = 'oai-authenticated-user-email'
  assert.equal(await identity({ 'X-Kovai-Client': '1' }), null)
  assert.equal(await identity({ [email]: 'anonymous' }), null)
  assert.equal(await identity({ 'oai-authenticated-user-id': 'A', [email]: 'a@example.org' }), 'A')
  const a = await identity({ [email]: 'a@example.org' })
  assert.match(a, /^mail-[0-9a-f]{64}$/)
  assert.equal(a, await identity({ [email]: 'A@example.org' }))
  assert.notEqual(a, await identity({ [email]: 'b@example.org' }))
})
