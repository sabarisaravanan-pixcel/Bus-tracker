import { readFileSync, readdirSync, mkdirSync } from 'node:fs'
import type { Plugin, Connect } from 'vite'
import { service, type Database, type Query } from '../worker/service.ts'

// Vite's demo uses the Worker handler with a local SQLite adapter. Its database
// stays outside public/ and is denied by the file server.
export function demoFleet(): Plugin {
  async function setup(server: { middlewares: Connect.Server }) {
    const { DatabaseSync } = await import('node:sqlite')
    mkdirSync('.kg', { recursive: true })
    const db = new DatabaseSync('.kg/simulator.sqlite3')
    db.exec('CREATE TABLE IF NOT EXISTS journal(file TEXT PRIMARY KEY)')
    for (const file of readdirSync('drizzle')
      .filter((x) => x.endsWith('.sql'))
      .sort()) {
      if (db.prepare('SELECT 1 FROM journal WHERE file=?').get(file)) continue
      db.exec('BEGIN')
      db.exec(readFileSync('drizzle/' + file, 'utf8'))
      db.prepare('INSERT INTO journal VALUES(?)').run(file)
      db.exec('COMMIT')
    }
    const adapter: Database = {
      prepare(sql) {
        let values: (string | number | null)[] = []
        const q: Query = {
          bind(...params) {
            values = params
            return q
          },
          async first<T>() {
            return (db.prepare(sql).get(...values) as T) ?? null
          },
          async run() {
            return { meta: { changes: Number(db.prepare(sql).run(...values).changes) } }
          },
        }
        return q
      },
      async batch(items) {
        return Promise.all(items.map((s) => s.run()))
      },
    }
    server.middlewares.use('/api/fleet', async (req, res) => {
      try {
        let data = ''
        for await (const x of req) {
          data += x
          if (data.length > 2600) {
            res.writeHead(413).end()
            return
          }
        }
        const request = new Request('http://localhost/api/fleet', {
          method: req.method,
          body: data || undefined,
          headers: req.headers as Record<string, string>,
        })
        const out = await service(request, adapter, 'local')
        res.writeHead(out.status, Object.fromEntries(out.headers.entries()))
        res.end(await out.text())
      } catch {
        res.writeHead(500).end()
      }
    })
  }
  return { name: 'kovai-demo', configureServer: setup, configurePreviewServer: setup }
}
