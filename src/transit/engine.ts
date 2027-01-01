import { routes, route, classes, dwell, timetable, vehicles, serves, type Route } from './network.ts'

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
// The departure is an absolute instant. This also works when no crew tab is open.
export function effective(t: Trip, now: number): Trip {
  if (t.mode !== 'wait' || !t.depart || t.depart > now) return t
  return { ...t, mode: 'run', started: t.depart, anchor: t.depart, depart: 0, elapsed: 0 }
}
export type Command = 'start' | 'hold' | 'slow' | 'signal' | 'advance' | 1 | 10 | 30
export function control(t: Trip, command: Command, now: number): Trip {
  t = effective(t, now)
  if (command === 'start' && t.mode !== 'wait') return t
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
  t = effective(t, now)
  const line = route(t.line)
  const departure = t.depart || t.started
  const times = timetable(line, departure)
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
  const overdue = waiting && !t.depart
  const eta = times.map((target, i) => {
    if (stale || overdue) return null
    if (i < p.current || (i === p.current && p.part > 0)) return null
    return now + wait + (Math.max(0, target - elapsed) * 1000) / rate(t)
  })
  const vehicle = vehicles[t.vehicle]
  return {
    id: t.id,
    departure,
    kind: classes[(auto?.paint ?? vehicle.paint) % 3],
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
const day = 86_400_000
export const midnight = (ms: number) => Math.floor((ms + 19_800_000) / day) * day - 19_800_000

// A service remains the same bus across countdown zero, midnight and polling.
// Include the two following slots, all active runs and the last finished run.
// No extra daytime frequency is silently generated at night.
export function fleet(now: number, feed: Feed, offline = false) {
  const buses: Bus[] = []
  if (feed.trip && route(feed.trip.line))
    buses.push(tracked(feed.trip, offline ? feed.now : now, feed.relay, offline))
  const today = midnight(now)
  routes.forEach((line) => {
    const slots = line.slots
    let i = slots.findIndex((x) => today + x * 60000 > now)
    if (i < 0) i = slots.length
    for (let j = i + 1; j >= i - 1 - slots.length; j--) {
      const pos = ((j % slots.length) + slots.length) % slots.length
      const date = today + Math.floor(j / slots.length) * day
      const started = date + slots[pos] * 60_000
      const wait = started > now
      const { n, slow } = assignment(line, date, pos)
      const t: Trip = {
        id: line.id + '-' + started,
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
      const bus = snapshot(t, now, 0, { reg: 'TN 38 N ' + (6200 + n), paint: n % 3 })
      buses.push(bus)
      // A later bus can overtake a delayed one. Search a full slow-trip
      // window before retiring older services, including across midnight.
      if (bus.atEnd && now - started > 2 * 3600_000) break
    }
  })
  return buses
}

function assignment(line: Route, date: number, pos: number) {
  const index = line.index * 2 + Number(line.reverse)
  const number = Math.floor((date + 19_800_000) / day) * line.slots.length + pos
  return { n: index * 50 + (((number % 50) + 50) % 50), slow: (number + index) % 11 === 0 }
}
export function dayBoard(line: Route, i: number, now: number) {
  const today = midnight(now)
  const results: { at: number; kind: Bus['kind'] }[] = []
  for (const date of [today - day, today]) {
    line.slots.forEach((minute, pos) => {
      const start = date + minute * 60_000
      const { n, slow } = assignment(line, date, pos)
      const at = start + (timetable(line, start)[i] + (i ? dwell : 0)) * 1000 * (slow ? 1.75 : 1)
      if (at >= today && at < today + day) results.push({ at, kind: classes[n % 3] })
    })
  }
  return results.sort((a, b) => a.at - b.at)
}
export function rehearsal(
  bus: Bus,
  board: number,
  now: number,
  started: number,
  exit = bus.line.stops.length - 1,
): Bus {
  const elapsed = timetable(bus.line, bus.departure)[board] + (board ? dwell : 0)
  const result = snapshot(
    {
      id: bus.id,
      line: bus.line.id,
      vehicle: 0,
      mode: 'run',
      started: bus.departure,
      anchor: started,
      elapsed,
      speed: 30,
      slow: bus.slow,
      lost: 0,
      completed: 0,
      depart: 0,
    },
    now,
    0,
    { paint: bus.paint, reg: bus.reg },
  )
  if (result.current < exit) return result
  const arrival =
    started + ((timetable(bus.line, bus.departure)[exit] - elapsed) * 1000 * (bus.slow ? 1.75 : 1)) / 30
  return {
    ...result,
    atEnd: true,
    current: exit,
    next: exit,
    state: 'arrived',
    standing: true,
    part: 0,
    velocity: 0,
    kmh: 0,
    elapsed: timetable(bus.line, bus.departure)[exit],
    eta: result.eta.map((_, i) => (i === exit ? arrival : null)),
  }
}
export function stopDeparture(b: Bus, i: number) {
  const stopTime = timetable(b.line, b.departure)[i]
  return (
    b.departure +
    ((stopTime + (i > 0 && i < b.line.stops.length - 1 ? dwell : 0)) * 1000 * (b.slow ? 1.75 : 1)) /
      b.rate
  )
}
function fits(b: Bus, from: string, to: string, query: string) {
  const q = query.trim().toLowerCase().replace(/\s+/g, '')
  return (
    serves(b.line, from, to) &&
    (!q || [b.reg, b.line.no].some((x) => x.toLowerCase().replace(/\s+/g, '').includes(q)))
  )
}
// Keep the latest departed service separate from boardable results. Never
// infer a passed stop just from a clock when the trip is held or offline.
export function previous(buses: Bus[], from: string, to: string, query = '') {
  if (!from) return
  return buses
    .filter((b) => fits(b, from, to, query) && !upcoming(b, b.line.stops.indexOf(from)))
    .sort(
      (a, b) =>
        stopDeparture(b, b.line.stops.indexOf(from)) - stopDeparture(a, a.line.stops.indexOf(from)),
    )[0]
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
  const time = (b: Bus) => b.eta[indices(b, from, to).board] ?? Infinity
  return buses
    .filter((b) => {
      if (!fits(b, from, to, query)) return false
      if (!from && !to) return b.custom || !b.atEnd
      const { board, exit } = indices(b, from, to)
      return board < exit && b.current + (b.part > 0 ? 1 : 0) <= board && !b.atEnd
    })
    .sort(
      (a, b) =>
        (!from && !to
          ? Number(b.custom) - Number(a.custom) ||
            Number(a.state === 'waiting') - Number(b.state === 'waiting')
          : 0) ||
        time(a) - time(b) ||
        Number(b.custom) - Number(a.custom) ||
        a.line.no.localeCompare(b.line.no),
    )
}
export function upcoming(bus: Bus, idx: number) {
  return bus.current < idx || (bus.current === idx && bus.part === 0)
}
export function minsTo(target: number | null, now: number) {
  return target == null ? null : Math.max(0, Math.ceil((target - now) / 60000))
}
export const clock = (ms: number) => new Date(ms + 19800000).toISOString().slice(11, 16)
