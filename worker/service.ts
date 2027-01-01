import { retention, validTrip, type Feed, type Write } from '../src/transit/engine.ts'

export interface Query {
  bind(...values: (string | number | null)[]): Query
  first<T>(): Promise<T | null>
  run(): Promise<{ meta: { changes: number } }>
}
export interface Database {
  prepare(sql: string): Query
  batch(statements: Query[]): Promise<unknown>
}
type RecordRow = { revision: number; trip: string | null; updated: number; relay: number | null }
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })

async function read(db: Database, owner: string, now: number): Promise<Feed> {
  const row = await db
    .prepare(
      "SELECT revision,trip,updated,(SELECT CASE WHEN MAX(seen)>? THEN MAX(seen) ELSE -MAX(ABS(seen)) END FROM relays WHERE owner = ? AND trip = json_extract(control.trip, '$.id')) AS relay FROM control WHERE owner = ?",
    )
    .bind(now - 22000, owner, owner)
    .first<RecordRow>()
  return {
    now,
    revision: row?.revision ?? 0,
    trip: row?.trip && row.updated > now - retention ? JSON.parse(row.trip) : null,
    relay: row?.relay ?? 0,
  }
}
// Hosted demo credentials only select the interface. The private host identity
// isolates the entire simulator, including the two roles, from every other user.
export async function service(req: Request, db: Database, owner: string | null) {
  if (!owner) return json({ error: 'Sign in required' }, 401)
  if (req.method === 'GET') return json(await read(db, owner, Date.now()))
  if (req.method !== 'POST') return json({}, 405)
  if (
    req.headers.get('x-kovai-client') !== '1' ||
    req.headers.get('sec-fetch-site') === 'cross-site' ||
    !req.headers.get('content-type')?.startsWith('application/json')
  )
    return json({}, 403)
  if (Number(req.headers.get('content-length')) > 2600) return json({}, 413)
  const body = await req.text()
  if (body.length > 2600) return json({}, 413)
  let data: Write
  try {
    data = JSON.parse(body)
  } catch {
    return json({}, 422)
  }
  const now = Date.now()
  const current = await read(db, owner, now)
  if (data?.kind === 'control') {
    if (!validTrip(data.trip, now)) return json({}, 422)
    if (current.revision !== data.revision) return json(current, 409)
    const trip = data.trip ? JSON.stringify(data.trip) : null
    const result = await db
      .prepare(
        'INSERT INTO control(owner,revision,trip,updated) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET revision=excluded.revision,trip=excluded.trip,updated=excluded.updated WHERE control.revision=?',
      )
      .bind(owner, current.revision + 1, trip, now, current.revision)
      .run()
    if (result.meta.changes !== 1) return json(await read(db, owner, Date.now()), 409)
    if (data.trip?.id !== current.trip?.id)
      await db
        .prepare('DELETE FROM relays WHERE owner=? AND trip=?')
        .bind(owner, current.trip?.id ?? '')
        .run()
  } else if (data?.kind === 'relay') {
    if (
      typeof data.lease !== 'string' ||
      !/^[a-zA-Z0-9-]{8,50}$/.test(data.lease) ||
      typeof data.on !== 'boolean'
    )
      return json({}, 422)
    if (!current.trip || data.id !== current.trip.id) return json(current, 409)
    const key = owner + '|' + data.lease
    const op = data.on
      ? db
          .prepare('INSERT OR REPLACE INTO relays(lease,owner,trip,seen) VALUES(?,?,?,?)')
          .bind(key, owner, data.id, now)
      : db
          .prepare('UPDATE relays SET seen=? WHERE lease=? AND owner=? AND trip=?')
          .bind(-now, key, owner, data.id)
    await op.run()
  } else return json({}, 422)
  return json(await read(db, owner, Date.now()))
}
