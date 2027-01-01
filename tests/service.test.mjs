import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, readFileSync } from 'node:fs'
import { fleetOwner } from '../worker/owner.ts'
import { service } from '../worker/service.ts'
import { dispatch } from '../src/transit/engine.ts'
test('hosted fleet isolates identities, survives polling and rejects stale writes', async () => {
  const db = new DatabaseSync(':memory:')
  for (const file of readdirSync('drizzle')
    .sort()
    .filter((f) => f.endsWith('.sql')))
    db.exec(readFileSync('drizzle/' + file, 'utf8'))
  const adapter = {
    prepare(sql) {
      const stmt = db.prepare(sql)
      return {
        bind(...args) {
          return { first: () => stmt.get(...args), run: () => ({ meta: stmt.run(...args) }) }
        },
      }
    },
  }
  const request = (owner, body, extra = {}) =>
    service(
      new Request('https://demo.invalid/api/fleet', {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', 'X-Kovai-Client': '1', ...extra },
        body: body ? JSON.stringify(body) : undefined,
      }),
      adapter,
      owner,
    )
  assert.equal((await request(null)).status, 401)
  const t = dispatch('3E-F', 2, Date.now(), 10)
  const write = { kind: 'control', revision: 0, trip: t }
  assert.equal((await request('A', write, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await request('A', { ...write, trip: { ...t, line: 'invalid' } })).status, 422)
  const one = await (await request('A', write)).json()
  assert.equal(one.revision, 1)
  assert.deepEqual((await (await request('A')).json()).trip, t)
  assert.equal((await (await request('B')).json()).trip, null)
  assert.equal((await request('A', write)).status, 409)
  const relay = { kind: 'relay', id: t.id, lease: 'sample-lease', on: true }
  assert.equal((await request('B', relay)).status, 409)
  assert.ok((await (await request('A', relay)).json()).relay > 0)
  assert.ok((await (await request('A', { ...relay, on: false })).json()).relay < 0)
  assert.equal(
    (await (await request('A', { kind: 'control', revision: 1, trip: null })).json()).trip,
    null,
  )
  assert.equal((await request('A', relay)).status, 409)
  const privateClient = () =>
    fleetOwner(
      new Request('https://demo.invalid/api/fleet', {
        headers: { 'oai-authenticated-user-email': 'crew@example.test' },
      }),
    )
  assert.equal((await request(await privateClient(), write)).status, 200)
  const read = await request(await privateClient())
  assert.equal(read.status, 200)
  assert.equal((await read.json()).trip.id, t.id)
  assert.equal((await request(null)).status, 401)
  db.close()
})
