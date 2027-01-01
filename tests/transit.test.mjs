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
  dayBoard,
  previous,
  stopDeparture,
  rehearsal,
  effective,
} from '../src/transit/engine.ts'
import { languageNames } from '../src/i18n.ts'
import { labels } from '../src/transit/labels.ts'
import { predict } from '../src/transit/eta.ts'
const now = Date.UTC(2027, 0, 1, 3, 30)
const demo = () => dispatch('95-F', 0, now)

test('all three stands have ordered routes in both directions and complete fare tables', () => {
  assert.equal(routes.length, 44)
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
  assert.equal(fare(route('95-F'), 0, 7), 10)
  assert.equal(fare(route('95-F'), 4, 7), 7)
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
  assert.equal(tracked(t, now + 315000).state, 'moving')
  assert.equal(tracked(t, now + 315000).elapsed, 15)
  assert.equal(tracked(t, now + 315000).current, 0)
  const start = control(t, 'start', now + 320000)
  assert.equal(tracked(start, now + 330000).state, 'moving')
  assert.equal(matching([tracked(start, now + 330000)], 'sing', 'gandhi').length, 0)
  assert.equal(matching([tracked(start, now + 330000)], 'puli', 'gandhi').length, 1)
  assert.equal(matching([tracked(start, now + 330000)], 'gandhi', 'puli').length, 0)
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
  const late = now + timetable(route(lost.line), now)[1] * 1000 + 10000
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

const empty = { revision: 0, trip: null, now, relay: 0 }
test('a timed departure moves without a new control request and does not restart on a late tap', () => {
  const t = dispatch('140-F', 0, now, 2)
  assert.equal(tracked(t, now + 119500).wait, 500)
  const later = now + 130000
  const active = effective(t, later)
  assert.equal(active.started, now + 120000)
  assert.equal(control(t, 'start', later).started, active.started)
  assert.ok(tracked(t, later).part > 0)
  assert.equal(tracked(t, later).state, 'moving')
  assert.equal(tracked(t, later).wait, 0)
  assert.equal(tracked(control(t, 'start', now + 5000), now + 6000).elapsed, 1)
})
test('daily board, on-road movement and departure identity agree down to the second', () => {
  const s = route('140-F')
  const departure = dayBoard(s, 0, now).find((x) => x.at >= now).at
  const pre = fleet(departure - 120000, empty)
  const waiting = pre.find((b) => b.line === s && b.departure === departure)
  assert.equal(waiting.wait, 120000)
  const post = fleet(departure + 8000, empty)
  const running = post.find((b) => b.id === waiting.id)
  assert.equal(running.state, 'moving')
  assert.equal(running.reg, waiting.reg)
  assert.ok(running.part > 0)
  assert.equal(previous(post, 'sing', 'gandhi', '140').id, waiting.id)
  const later = matching(post, 'sing', 'gandhi', '140')
  assert.ok(later.length >= 2 && later[0].departure < later[1].departure)
  const mid = s.stops.indexOf('hope')
  const leaves = stopDeparture(running, mid)
  const docked = fleet(leaves - 500, empty).find((b) => b.id === waiting.id)
  assert.equal(docked.state, 'boarding')
  assert.equal(matching([docked], 'hope', 'gandhi').length, 1)
  const passed = fleet(leaves + 500, empty).find((b) => b.id === waiting.id)
  assert.equal(matching([passed], 'hope', 'gandhi').length, 0)
  assert.equal(previous([passed], 'hope', 'gandhi').id, passed.id)
  assert.ok(dayBoard(s, mid, now).some((b) => b.at === leaves && b.kind === running.kind))
  assert.ok(rehearsal(waiting, mid, now + 1000, now).part > 0)
})
test('distance and vehicle class determine all intermediate fares in either direction', () => {
  for (const l of routes) {
    assert.deepEqual(
      l.slots,
      [...new Set(l.slots)].sort((a, b) => a - b),
    )
    assert.ok(l.slots.length > 0 && l.slots.every((x) => x >= 0 && x < 1440))
    const last = l.stops.length - 1
    for (let i = 0; i < last; i++)
      for (let j = i + 1; j <= last; j++) {
        for (const cls of ['ordinary', 'express', 'deluxe']) {
          const price = fare(l, i, j, cls)
          assert.ok(price > 0)
          assert.equal(price, fare(reversed(l), last - j, last - i, cls))
          if (j > i + 1) assert.ok(price >= fare(l, i, j - 1, cls))
        }
      }
  }
  const line = route('140-F')
  assert.deepEqual(
    ['ordinary', 'express', 'deluxe'].map((k) => fare(line, 0, 10, k)),
    [10, 15, 21],
  )
  assert.equal(fare(line, 3, 5, 'express'), 9)
  assert.equal(fare(line, 3, 4, 'express'), 7)
  assert.equal(fare(line, 3, 12, 'express'), null)
  assert.equal(fare(line, NaN, 5), null)
  assert.equal(fare(line, 3, 10, 'deluxe'), 19)
  assert.equal(fare(line, 3, 3), null)
})
test('all city terminal pairs have a past and two later services even at the day boundary', () => {
  for (const at of [now, Date.UTC(2027, 0, 1, 18, 29, 59), Date.UTC(2027, 0, 1, 18, 30, 2)]) {
    const list = fleet(at, empty)
    assert.equal(new Set(list.map((b) => b.id)).size, list.length)
    for (const a of terminals)
      for (const b of terminals)
        if (a !== b) {
          assert.ok(previous(list, a, b))
          assert.ok(matching(list, a, b).length >= 2)
        }
  }
})

test('accelerated passenger preview stops at the selected exit and never changes the shared bus', () => {
  const bus = fleet(now, empty).find((b) => b.line.id === '140-F' && b.state === 'waiting')
  const reached = rehearsal(bus, 3, now + 90000, now, 5)
  assert.equal(reached.current, 5)
  assert.equal(reached.state, 'arrived')
  assert.equal(reached.kmh, 0)
  assert.equal(reached.eta[6], null)
  assert.equal(bus.state, 'waiting')
})
test('boarding searches show the soonest bus even with a later crew dispatch', () => {
  const t = dispatch('140-F', 1, now, 10)
  const b = dispatch('140-F', 0, now, 2)
  const later = tracked(t, now),
    earlier = { ...tracked(b, now), custom: false }
  assert.equal(matching([later, earlier], 'sing', 'gandhi')[0].id, b.id)
  assert.equal(matching([later, earlier], '', '')[0].id, t.id)
})

test('no delayed service disappears when a faster, later bus finishes first', () => {
  const line = route('140-F')
  const at = now - 30 * 60_000
  const scheduled = dayBoard(line, 0, at)
  for (const b of scheduled.filter((x) => x.at >= at && x.at < at + 3600000)) {
    const justStarted = fleet(b.at + 1000, empty).find((x) => x.line === line && x.departure === b.at)
    const duration = timetable(line, b.at).at(-1) * 1000 * (justStarted.slow ? 1.75 : 1)
    assert.ok(duration < 2 * 3600000)
    const ending = fleet(b.at + duration - 1, empty).find((x) => x.id === justStarted.id)
    assert.ok(ending && !ending.atEnd)
  }
})
