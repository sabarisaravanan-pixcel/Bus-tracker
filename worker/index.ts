import { fleetOwner } from './owner.ts'
import { service, type Database } from './service.ts'
import page from '../dist/client/index.html?raw'

export default {
  async fetch(
    request: Request,
    env: { DB: Database; ASSETS?: { fetch(req: Request): Promise<Response> } },
  ) {
    const path = new URL(request.url).pathname
    if (path === '/api/fleet') return service(request, env.DB, await fleetOwner(request))
    if (path === '/' || path === '/index.html')
      return new Response(page, {
        headers: { 'content-type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' },
      })
    return env.ASSETS?.fetch(request) ?? new Response('Not found', { status: 404 })
  },
}
