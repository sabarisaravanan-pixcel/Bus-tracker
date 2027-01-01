import raw from './network.json' with { type: 'json' }
import { hourIST, predict } from './eta.ts'
export const terminals = raw.terminals
export const vehicles = raw.vehicles
export const stops = raw.stops as Record<string, (string | number)[]>
export const ids = Object.keys(stops)
export function stopName(id: string, locale = 'en') {
  return String(stops[id]?.[locale === 'ta' ? 1 : 0] ?? id)
}
export function coord(id: string): [number, number] {
  return [Number(stops[id][2]), Number(stops[id][3])]
}
export const routes = raw.lines.flatMap((l, index) =>
  [false, true].map((reverse) => {
    const dir = <T>(xs: T[]) => (reverse ? [...xs].reverse() : xs)
    return {
      ...l,
      index,
      reverse,
      id: l.no + (reverse ? '-R' : '-F'),
      stops: dir(l.stops),
      mins: dir(l.mins),
      km: dir(l.km),
      from: reverse ? l.stops.at(-1)! : l.stops[0],
      to: reverse ? l.stops[0] : l.stops.at(-1)!,
    }
  }),
)
export type Route = (typeof routes)[number]
export function route(id: string) {
  return routes.find((l) => l.id === id)!
}
export function reversed(line: Route) {
  return route(line.no + (line.reverse ? '-F' : '-R'))
}
export function fare(line: Route, start: number, end: number) {
  if (start < 0 || end <= start || end >= line.stops.length) return null
  return line.fares[end - start]
}
export function serves(line: Route, from: string, to: string) {
  const a = line.stops.indexOf(from),
    b = line.stops.indexOf(to)
  return (!from || a >= 0) && (!to || b >= 0) && (!from || !to || b > a)
}
const cache = new Map<string, number[]>()
export const dwell = 16
export function timetable(line: Route, started: number) {
  const hour = hourIST(started)
  const key = line.id + '-' + hour
  if (!cache.has(key)) {
    const times = [0]
    for (let i = 0; i < line.mins.length; i++)
      times.push(times[i] + predict(line.mins[i], line.km[i], hour) + (i ? dwell : 0))
    cache.set(key, times)
  }
  return cache.get(key)!
}
