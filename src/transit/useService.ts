import { useCallback, useEffect, useRef, useState } from 'react'
import { route } from './network.ts'
import { effective, fleet, type Feed, type Trip, type Write } from './engine.ts'

const empty: Feed = { revision: 0, trip: null, relay: 0, now: 0 }

export function useService(expire: () => void) {
  const [data, update] = useState<Feed>(empty)
  const [now, tick] = useState(Date.now)
  const [busy, setBusy] = useState(false)
  const [local, setLocal] = useState(false)
  const sandbox = useRef<Feed | null>(null)
  const [failed, setFailed] = useState(false)
  const [conflict, setConflict] = useState(false)
  const offset = useRef(0)
  const seq = useRef(0)
  const applied = useRef(0)
  const lock = useRef(false)
  const expired = useRef(expire)
  expired.current = expire
  const sync = useCallback(async (body?: Write) => {
    const id = ++seq.current,
      before = Date.now()
    // Only a first, unauthenticated hosted demo can use a transient, isolated
    // simulation. Never write its commands to a remote fleet or an API account.
    if (sandbox.current) {
      const f = sandbox.current
      if (body?.kind === 'control') {
        f.trip = body.trip
        f.revision++
        f.relay = 0
      } else if (body?.kind === 'relay' && body.id === f.trip?.id) f.relay = body.on ? before : -before
      update({ ...f, now: before })
      return true
    }
    const abort = new AbortController()
    const cancel = setTimeout(() => abort.abort(), 7500)
    try {
      const response = await fetch('/api/fleet', {
        cache: 'no-store',
        credentials: 'same-origin',
        signal: abort.signal,
        ...(body
          ? {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'X-Kovai-Client': '1' },
              body: JSON.stringify(body),
            }
          : {}),
      })
      if (response.status === 401 && import.meta.env.MODE === 'api') {
        expired.current()
        return false
      }
      if (response.status === 401 && !body && applied.current === 0) {
        sandbox.current = { ...empty, now: Date.now() }
        applied.current = id
        setLocal(true)
        setFailed(false)
        update({ ...sandbox.current })
        return true
      }
      if (sandbox.current) return false
      if (!response.ok && response.status !== 409) throw Error('service')
      const f: Feed = await response.json()
      if (!Number.isFinite(f.now) || !Number.isInteger(f.revision)) throw Error('snapshot')
      if (response.status === 409 && body?.kind === 'control') setConflict(true)
      if (id >= applied.current) {
        applied.current = id
        offset.current = f.now - Math.round((before + Date.now()) / 2)
        if (f.trip && !route(f.trip.line)) f.trip = null
        update((old) => (f.revision >= old.revision ? f : old))
        tick(Date.now() + offset.current)
        setFailed(false)
      }
      return response.ok
    } catch {
      if (id >= applied.current) setFailed(true)
      return false
    } finally {
      clearTimeout(cancel)
    }
  }, [])
  useEffect(() => {
    let timer = 0,
      stop = false
    async function poll() {
      clearTimeout(timer)
      if (!document.hidden && !lock.current) await sync()
      if (!stop) {
        clearTimeout(timer)
        timer = window.setTimeout(poll, 3200)
      }
    }
    void poll()
    document.addEventListener('visibilitychange', poll)
    window.addEventListener('online', poll)
    const timer2 = window.setInterval(() => tick(Date.now() + offset.current), 1000)
    return () => {
      stop = true
      clearInterval(timer2)
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', poll)
      window.removeEventListener('online', poll)
    }
  }, [sync])
  async function save(trip: Trip | null) {
    if (lock.current || !data.now) return false
    lock.current = true
    setBusy(true)
    setConflict(false)
    try {
      return await sync({ kind: 'control', revision: data.revision, trip })
    } finally {
      setBusy(false)
      lock.current = false
    }
  }
  return {
    data: data.trip ? { ...data, trip: effective(data.trip, failed ? data.now : now) } : data,
    now,
    fleet: fleet(now, data, failed),
    save,
    failed,
    busy,
    local,
    conflict,
    sync,
    clear: () => setConflict(false),
    timestamp: () => Date.now() + offset.current,
  }
}
export type Service = ReturnType<typeof useService>
export function useRelay(id: string | undefined, sync: Service['sync']) {
  const [sharing, toggle] = useState(false)
  const lease = useRef('')
  useEffect(() => {
    if (!sharing || !id) return
    if (!lease.current) lease.current = crypto.randomUUID()
    const key = lease.current
    const send = (on: boolean) => sync({ kind: 'relay', id, lease: key, on })
    const ping = () => void send(!document.hidden)
    ping()
    const timer = window.setInterval(() => {
      if (!document.hidden) void send(true)
    }, 7800)
    document.addEventListener('visibilitychange', ping)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', ping)
      void send(false)
    }
  }, [sharing, id, sync])
  return [sharing, toggle] as const
}
