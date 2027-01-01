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
      slots: (reverse ? l.back : l.forward)
        .split(' ')
        .map((time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3))),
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
export const classes = ['ordinary', 'express', 'deluxe'] as const
export type FareClass = (typeof classes)[number]
// Indicative town fares in rupees. Replace with operator fare-stage IDs
// and the official origin/destination matrix when available.
const byStage = {
  ordinary: [5, 6, 7, 8, 9, 10, 11, 12, 13, 14],
  express: [7, 9, 10, 12, 13, 15, 16, 18, 19, 21],
  deluxe: [11, 13, 15, 17, 19, 21, 23, 25, 27, 29],
}
export function distance(line: Route, start: number, end: number) {
  return line.km.slice(start, end).reduce((sum, x) => sum + Math.round(x * 1000), 0)
}
export function fare(line: Route, start: number, end: number, kind: FareClass = 'ordinary') {
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end <= start ||
    end >= line.stops.length
  )
    return null
  const stages = Math.ceil(distance(line, start, end) / 2000)
  return byStage[kind][stages - 1] ?? null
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
