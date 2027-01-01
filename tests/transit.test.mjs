import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  route,
  routes,
  terminals,
  vehicles,
  timetable,
  stops,
  reversed,
  serves,
  fare,
} from '../src/transit/network.ts'
import {
  control,
  dispatch,
  tracked,
  matching,
  validTrip,
  fleet,
  relayTTL,
  clock,
} from '../src/transit/engine.ts'
import { languageNames } from '../src/i18n.ts'
import { labels } from '../src/transit/labels.ts'
import { predict } from '../src/transit/eta.ts'
const now = Date.UTC(2027, 0, 1, 3, 30)
const demo = () => dispatch('95-F', 0, now)

test('all three stands have ordered routes in both directions and complete fare tables', () => {
  assert.equal(routes.length, 10)
  for (const a of terminals)
    for (const b of terminals) if (a !== b) assert.ok(routes.some((l) => l.from === a && l.to === b))
  for (const l of routes) {
    const times = timetable(l, now)
    assert.equal(l.stops.length, times.length)
    assert.equal(l.km.length, l.mins.length)
    assert.deepEqual([...l.stops].reverse(), reversed(l).stops)
    for (let i = 0; i < times.length; i++) {
      assert.ok(stops[l.stops[i]])
      if (i > 0) assert.ok(times[i - 1] < times[i])
      for (let j = 0; j < times.length; j++) {
        assert.equal(serves(l, l.stops[i], l.stops[j]), i < j)
        assert.equal(i < j, Number.isFinite(fare(l, i, j)))
      }
    }
  }
  assert.equal(fare(route('95-F'), 0, 9), 12)
  assert.equal(fare(route('95-F'), 4, 9), 8)
  assert.equal(fare(route('95-F'), 4, 3), null)
})
test('all 8 languages include every transit control', () => {
  for (const code of Object.keys(languageNames))
    for (const [key, value] of Object.entries(labels(code))) assert.ok(value?.trim(), code + ' ' + key)
})
test('estimated durations use samples and vary with the hour', () => {
  assert.equal(clock(now), '09:00')
  assert.ok(predict(4, 1.3, 9) > predict(4, 1.3, 13))
  assert.equal(predict(4, 1, 8, [[4, 1, 8, 270]]), 270)
  assert.equal(predict(4, 1, 8, []), 240)
})
test('a controlled bus is visible to passengers before, during and after layover', () => {
  const t = dispatch('95-F', 0, now, 5)
  const feed = { now, trip: t, revision: 1, relay: 0 }
  const selection = matching(fleet(now, feed), 'sing', 'gandhi', '5095')
  assert.equal(selection[0].id, t.id)
  assert.equal(selection[0].eta[0], now + 300000)
  assert.equal(tracked(t, now + 315000).overdue, true)
  assert.equal(tracked(t, now + 315000).current, 0)
  const start = control(t, 'start', now + 320000)
  assert.equal(tracked(start, now + 330000).state, 'moving')
  assert.equal(matching([tracked(start, now + 330000)], 'sing', 'gandhi').length, 0)
  assert.equal(matching([tracked(start, now + 330000)], 'sun', 'gandhi').length, 1)
  assert.equal(matching([tracked(start, now + 330000)], 'gandhi', 'sun').length, 0)
})
test('traffic freezes the bus and rolls ETAs forward without false stop crossings', () => {
  const stop = control(demo(), 'hold', now + 20000)
  const before = tracked(stop, stop.anchor)
  const after = tracked(stop, stop.anchor + 900000)
  assert.equal(after.part, before.part)
  assert.equal(after.current, 0)
  assert.equal(after.kmh, 0)
  assert.equal(after.eta[1] - before.eta[1], 900000)
  const resume = control(stop, 'hold', now + 920000)
  const slow = control(resume, 'slow', resume.anchor)
  assert.ok(tracked(slow, resume.anchor).eta[1] > after.eta[1])
  assert.ok(tracked(slow, resume.anchor + 20000).kmh < tracked(resume, resume.anchor + 20000).kmh)
})
test('loss does not mark stops passed, backup expires and crew has priority', () => {
  const lost = control(demo(), 'signal', now + 2000)
  const late = now + 400000
  const missing = tracked(lost, late)
  assert.equal(missing.state, 'offline')
  assert.equal(missing.current, 0)
  assert.ok(missing.eta.every((x) => x === null))
  const backup = tracked(lost, late, late - 2000)
  assert.equal(backup.source, 'backup')
  assert.ok(backup.current > 0)
  assert.equal(tracked(lost, late + relayTTL, late).source, 'missing')
  assert.equal(tracked(lost, late + 1000, -late).seen, late)
  assert.equal(tracked(control(lost, 'signal', late), late, late).source, 'crew')
})
test('the same vehicle reaches the terminus and makes a new reverse trip with a fresh identity', () => {
  let trip = demo()
  const count = route(trip.line).stops.length
  for (let i = 1; i < count; i++) {
    trip = control(trip, 'advance', trip.anchor + 50)
    assert.equal(tracked(trip, trip.anchor).current, i)
  }
  assert.equal(tracked(trip, trip.anchor).state, 'arrived')
  const back = dispatch(reversed(route(trip.line)).id, trip.vehicle, trip.anchor, 10, 1)
  assert.equal(tracked(back, trip.anchor).wait, 600000)
  assert.equal(route(back.line).from, 'gandhi')
  assert.notEqual(back.id, trip.id)
  assert.equal(back.vehicle, trip.vehicle)
})
test('simulator keeps a stable bus identity and rejects malformed commands', () => {
  const tr = demo()
  const fast = control(tr, 30, now + 15000)
  assert.equal(tracked(fast, fast.anchor + 1000).elapsed, 45)
  assert.equal(validTrip(fast, fast.anchor), true)
  for (const bad of [
    { line: 'bogus' },
    { speed: 3 },
    { vehicle: vehicles.length },
    { elapsed: -1 },
    { mode: 'off' },
    { anchor: Infinity },
  ])
    assert.equal(validTrip({ ...tr, ...bad }, now), false)
  const sims = fleet(now, { trip: null, relay: 0, now, revision: 0 })
  assert.equal(new Set(sims.map((s) => s.reg)).size, sims.length)
  assert.ok(sims.every((b) => b.eta.every((x) => x === null || x >= now)))
  for (const line of routes) assert.ok(sims.some((b) => b.line === line && b.state === 'waiting'))
})
