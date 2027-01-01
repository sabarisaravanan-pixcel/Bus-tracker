import { routes, route, dwell, timetable, vehicles, serves, type Route } from './network.ts'

export const relayTTL = 22_000
export const retention = 6 * 3600_000
export type Trip = {
  id: string
  line: string
  vehicle: number
  mode: 'run' | 'wait' | 'hold'
  started: number
  anchor: number
  elapsed: number
  speed: 1 | 10 | 30
  slow: boolean
  depart: number
  lost: number
  completed: number
}
export type Feed = { revision: number; trip: Trip | null; relay: number; now: number }
export type Write =
  | { kind: 'control'; revision: number; trip: Trip | null }
  | { kind: 'relay'; id: string; lease: string; on: boolean }
export function validTrip(t: Trip | null, now: number) {
  if (t === null) return true
  if (
    !t ||
    typeof t !== 'object' ||
    !route(t.line) ||
    !Number.isInteger(t.vehicle) ||
    !vehicles[t.vehicle]
  )
    return false
  if (typeof t.id !== 'string' || !/^[A-Za-z0-9-]{1,50}$/.test(t.id)) return false
  if (
    !['run', 'hold', 'wait'].includes(t.mode) ||
    ![1, 10, 30].includes(t.speed) ||
    typeof t.slow !== 'boolean'
  )
    return false
  if (
    ![t.anchor, t.started, t.lost, t.depart, t.completed].every((v) => Number.isSafeInteger(v) && v >= 0)
  )
    return false
  return (
    t.completed < 10000 &&
    t.started <= t.anchor &&
    t.anchor <= now + 15000 &&
    t.anchor >= now - retention &&
    t.depart <= now + 601000 &&
    t.lost <= t.anchor &&
    Number.isFinite(t.elapsed) &&
    t.elapsed >= 0 &&
    t.elapsed <= 86400
  )
}
export function dispatch(line: string, vehicle: number, now: number, minutes = 0, completed = 0): Trip {
  return {
    id: crypto.randomUUID(),
    line,
    vehicle,
    mode: minutes ? 'wait' : 'run',
    started: now,
    anchor: now,
    elapsed: 0,
    speed: 1,
    slow: false,
    depart: minutes ? now + minutes * 60000 : 0,
    lost: 0,
    completed,
  }
}
const rate = (trip: Trip) => trip.speed / (trip.slow ? 1.75 : 1)
function runningTime(t: Trip, now: number) {
  return t.elapsed + (t.mode === 'run' ? (Math.max(0, now - t.anchor) * rate(t)) / 1000 : 0)
}
export type Command = 'start' | 'hold' | 'slow' | 'signal' | 'advance' | 1 | 10 | 30
export function control(t: Trip, command: Command, now: number): Trip {
  const anchor = Math.max(now, t.anchor)
  const times = timetable(route(t.line), t.started)
  const elapsed = Math.min(runningTime(t, anchor), times.at(-1)!)
  const next = { ...t, elapsed, anchor }
  if (typeof command === 'number') next.speed = command
  else if (command === 'hold') next.mode = t.mode === 'hold' ? 'run' : 'hold'
  else if (command === 'start') {
    next.mode = 'run'
    next.depart = 0
    next.started = anchor
  } else if (command === 'slow') next.slow = !t.slow
  else if (command === 'signal') next.lost = t.lost ? 0 : anchor
  else if (command === 'advance') {
    next.elapsed = times.find((s) => s > elapsed + 0.001) ?? times.at(-1)!
    next.mode = 'run'
  }
  return next
}
export type State = 'moving' | 'waiting' | 'arrived' | 'hold' | 'boarding' | 'offline'
export type Source = 'auto' | 'crew' | 'backup' | 'missing'
export function locate(line: Route, times: number[], elapsed: number) {
  const end = times.length - 1
  let i = times.length - 1
  while (i > 0 && times[i] > elapsed) i--
  const current = Math.max(0, i)
  const atEnd = current === end
  const next = atEnd ? end : current + 1
  const start = times[current] + (current === 0 ? 0 : dwell)
  const part = atEnd ? 0 : Math.max(0, Math.min(1, (elapsed - start) / (times[next] - start)))
  const standing = atEnd || elapsed <= start
  const velocity = standing ? 0 : Math.round((3600 * line.km[current]) / (times[next] - start))
  return { current, next, part, atEnd, standing, velocity }
}
function snapshot(
  t: Trip,
  now: number,
  relay: number,
  auto?: { reg: string; paint: number },
  unreached = false,
) {
  const line = route(t.line)
  const times = timetable(line, t.started)
  const source: Source = auto
    ? 'auto'
    : !t.lost
      ? 'crew'
      : relay > 0 && now - relay < relayTTL
        ? 'backup'
        : 'missing'
  const seen =
    source === 'missing'
      ? Math.min(now, Math.max(t.lost, Math.abs(relay)))
      : source === 'backup'
        ? Math.min(relay, now)
        : now
  const waiting = t.mode === 'wait',
    stale = unreached || source === 'missing'
  const elapsed = waiting ? 0 : Math.min(times.at(-1)!, runningTime(t, seen))
  const p = locate(line, times, elapsed)
  const state: State = stale
    ? 'offline'
    : waiting
      ? 'waiting'
      : p.atEnd
        ? 'arrived'
        : t.mode === 'hold'
          ? 'hold'
          : p.standing
            ? 'boarding'
            : 'moving'
  const wait = Math.max(0, t.depart - now)
  const overdue = waiting && !wait
  const eta = times.map((target, i) => {
    if (stale || overdue) return null
    if (i < p.current || (i === p.current && p.part > 0)) return null
    return now + wait + (Math.max(0, target - elapsed) * 1000) / rate(t)
  })
  const vehicle = vehicles[t.vehicle]
  return {
    id: t.id,
    reg: auto?.reg ?? vehicle.id,
    paint: auto?.paint ?? vehicle.paint,
    custom: !auto,
    line,
    state,
    source,
    seen,
    elapsed,
    eta,
    wait,
    overdue,
    slow: t.slow,
    rate: t.speed,
    ...p,
    kmh: state === 'moving' ? Math.round(p.velocity / (t.slow ? 1.75 : 1)) : 0,
  }
}
export type Bus = ReturnType<typeof snapshot>
export function tracked(t: Trip, now: number, relay = 0, unreached = false) {
  return snapshot(t, now, relay, undefined, unreached)
}
// Each route direction has staggered departures. IDs and start times stay fixed
// throughout one run, preventing a freshly dispatched bus inheriting a rider.
export function fleet(now: number, feed: Feed, offline = false) {
  const buses: Bus[] = []
  if (feed.trip) buses.push(tracked(feed.trip, offline ? feed.now : now, feed.relay, offline))
  routes.forEach((line, index) => {
    const headway = 10 * 60 * 1000
    const first = Math.floor((now + index * 47000) / headway) * headway - index * 47000
    for (let k = -1; k < 9; k++) {
      const started = first - k * headway
      const number = Math.round((started + index * 47000) / headway)
      const slow = (number + index) % 7 === 0
      const wait = started > now
      const t: Trip = {
        id: line.id + '-' + number,
        line: line.id,
        mode: wait ? 'wait' : 'run',
        vehicle: 0,
        started,
        anchor: started,
        elapsed: 0,
        depart: wait ? started : 0,
        lost: 0,
        speed: 1,
        slow,
        completed: 0,
      }
      if (runningTime(t, now) > timetable(line, started).at(-1)! + 30) continue
      const n = index * 10 + (number % 10)
      buses.push(snapshot(t, now, 0, { reg: 'TN 38 N ' + (6200 + n), paint: n % 3 }))
    }
  })
  return buses
}
export function indices(bus: Bus, from: string, to: string) {
  const { line } = bus
  const board = from
    ? line.stops.indexOf(from)
    : Math.min(line.stops.length - 2, bus.current + (bus.part > 0 ? 1 : 0))
  const exit = to ? line.stops.indexOf(to) : line.stops.length - 1
  return { board, exit }
}
export function matching(buses: Bus[], from: string, to: string, query = '') {
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  const time = (b: Bus) => b.eta[indices(b, from, to).board] ?? Infinity
  return buses
    .filter((b) => {
      if (!serves(b.line, from, to)) return false
      if (q && ![b.reg, b.line.no].some((x) => x.toLowerCase().replace(/\s+/g, '').includes(q)))
        return false
      if (!from && !to) return true
      const { board, exit } = indices(b, from, to)
      return board < exit && b.current + (b.part > 0 ? 1 : 0) <= board && !b.atEnd
    })
    .sort(
      (a, b) =>
        Number(b.custom) - Number(a.custom) || time(a) - time(b) || a.line.no.localeCompare(b.line.no),
    )
}
export function upcoming(bus: Bus, idx: number) {
  return bus.current < idx || (bus.current === idx && bus.part === 0)
}
export function minsTo(target: number | null, now: number) {
  return target == null ? null : Math.max(0, Math.ceil((target - now) / 60000))
}
export const clock = (ms: number) => new Date(ms + 19800000).toISOString().slice(11, 16)
