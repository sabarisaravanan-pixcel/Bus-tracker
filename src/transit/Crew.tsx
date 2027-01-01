import { useRef, useState, useEffect } from 'react'
import {
  ArrowDownUp,
  BusFront,
  ChevronDown,
  Timer,
  Play,
  Square,
  TrafficCone,
  SkipForward,
  RadioTower,
  WifiOff,
  Clock3,
  Eye,
  Pause,
  Info,
  ChevronRight,
} from 'lucide-react'
import { dispatch, tracked, control, clock, type Command } from './engine.ts'
import { classes, vehicles, routes, terminals, reversed, stopName } from './network.ts'
import type { Service } from './useService.ts'
import { Detail, StopPicker, Status, type View } from './Detail'
import { paints } from '../bus/paints.ts'
import { translations } from '../i18n.ts'

export function Crew({ v, service, peek }: { v: View; service: Service; peek: () => void }) {
  const { now, t, locale } = v,
    s = translations[locale]
  const { busy, data, failed, save, timestamp } = service
  const trip = data.trip
  const [stand, selectStand] = useState(terminals[0])
  const [lineId, chooseLine] = useState('')
  const [vehicle, setVehicle] = useState(0)
  const lines = routes.filter((l) => l.from === stand)
  const line = lines.find((x) => x.id === lineId) ?? lines[0]
  const planned = useRef<ReturnType<typeof dispatch> | null>(null)
  if (!planned.current || planned.current.line !== line.id || planned.current.vehicle !== vehicle)
    planned.current = dispatch(line.id, vehicle, now)
  const bus = trip ? service.fleet[0] : tracked({ ...planned.current, anchor: now }, now)
  const [delay, setDelay] = useState(5)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => setConfirm(false), [trip?.id])
  const waiting = trip?.mode === 'wait'
  const onHold = trip?.mode === 'hold'
  const arrived = bus.atEnd
  const change = (cmd: Command) => trip && void save(control(trip, cmd, timestamp()))
  const start = (minutes = 0) => void save(dispatch(line.id, vehicle, timestamp(), minutes))
  function backTrip() {
    if (!trip) return
    const t = dispatch(reversed(bus.line).id, trip.vehicle, timestamp(), delay, trip.completed + 1)
    void save({ ...t, speed: trip.speed })
  }
  const waitOptions = (
    <div className="kg-segments">
      {[2, 5, 10].map((m) => (
        <button key={m} aria-pressed={delay === m} onClick={() => setDelay(m)}>
          {m} {t.min}
        </button>
      ))}
    </div>
  )
  return (
    <div className="kg-layout kg-crew">
      <aside className="kg-side">
        <div className="kg-find">
          <div className="kg-side-head">
            <h1>{trip ? t.duty : t.newTrip}</h1>
            {trip && <Status bus={bus} t={t} />}
          </div>
          <fieldset className="kg-controls" disabled={busy || !data.now || failed}>
            {!trip ? (
              <>
                <StopPicker
                  items={terminals}
                  label={t.stand}
                  value={stand}
                  locale={locale}
                  onChange={(x) => {
                    selectStand(x)
                    chooseLine('')
                  }}
                />
                <label className="kg-choice">
                  <span>{t.line}</span>
                  <div>
                    <select
                      value={line.id}
                      onChange={(e) => chooseLine(e.target.value)}
                      aria-label={t.line}
                    >
                      {lines.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.no} · {stopName(l.to, locale)} · {t.via} {stopName(l.via, locale)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={17} />
                  </div>
                </label>
                <div className="kg-vehicles">
                  <p>{t.vehicle}</p>
                  <label className="kg-choice">
                    <div>
                      <select
                        aria-label={t.vehicle}
                        value={vehicle}
                        onChange={(e) => setVehicle(Number(e.target.value))}
                      >
                        {vehicles.map((a, i) => (
                          <option key={a.id} value={i}>
                            {a.id} · {t[classes[a.paint]]}
                          </option>
                        ))}
                      </select>
                      <ChevronDown size={17} />
                    </div>
                  </label>
                  {vehicles.slice(0, 3).map((a, i) => (
                    <button
                      key={i}
                      aria-pressed={vehicles[vehicle].paint === i}
                      onClick={() => setVehicle(vehicle - (vehicle % 3) + i)}
                    >
                      <img src={'/bus/' + paints[a.paint].id + '.webp?v=kovai6'} alt="" />
                      {t[classes[a.paint]]}
                      <i />
                    </button>
                  ))}
                </div>
                <button className="kg-button fill" onClick={() => start()}>
                  <Play />
                  {t.start}
                </button>
                <div className="kg-waiter">
                  {waitOptions}
                  <button className="kg-button muted" onClick={() => start(delay)}>
                    <Timer />
                    {t.prepare}
                  </button>
                </div>
                <p className="kg-note">
                  <Info size={16} />
                  {t.startNote}
                </p>
              </>
            ) : (
              <>
                <div className="kg-assigned">
                  <b>
                    <BusFront />
                    {bus.reg}
                  </b>
                  <span>
                    {t.trip} {trip.completed + 1}
                  </span>
                </div>
                {waiting ? (
                  <>
                    <div className="kg-count">
                      <Clock3 />
                      <div>
                        <small>
                          {t.leaves} · {clock(trip.depart)} IST
                        </small>
                        <strong>
                          {bus.overdue
                            ? t.due
                            : Math.floor(bus.wait / 60000) +
                              ':' +
                              String(Math.floor(bus.wait / 1000) % 60).padStart(2, '0')}
                        </strong>
                      </div>
                    </div>
                    <p className="kg-note">
                      <Info size={16} />
                      {t.startNote}
                    </p>
                    <button className="kg-button fill" onClick={() => change('start')}>
                      <Play />
                      {t.start}
                    </button>
                  </>
                ) : arrived ? (
                  <>
                    <div className="kg-count">
                      <Timer />
                      <div>
                        <small>{t.arrived}</small>
                        <strong>{stopName(bus.line.to, locale)}</strong>
                      </div>
                    </div>
                    <p className="kg-note">
                      {stopName(bus.line.to, locale)} <ChevronRight size={18} />
                      {stopName(bus.line.from, locale)}
                    </p>
                    {waitOptions}
                    <button className="kg-button fill" onClick={backTrip}>
                      <ArrowDownUp />
                      {t.backTrip}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="kg-count">
                      <BusFront />
                      <div>
                        <small>{t.next}</small>
                        <strong>{stopName(bus.line.stops[bus.next], locale)}</strong>
                      </div>
                    </div>
                    <fieldset disabled={!!trip.lost} className="kg-controls">
                      <div>
                        <p>{t.simspeed}</p>
                        <div className="kg-segments">
                          {([1, 10, 30] as const).map((x) => (
                            <button key={x} aria-pressed={trip.speed === x} onClick={() => change(x)}>
                              {x}×
                            </button>
                          ))}
                        </div>
                      </div>
                      <button
                        disabled={onHold}
                        className="kg-button fill"
                        onClick={() => change('advance')}
                      >
                        <SkipForward />
                        {t.advance}
                      </button>
                      <button
                        className="kg-button muted"
                        aria-pressed={onHold}
                        onClick={() => change('hold')}
                      >
                        {onHold ? <Play /> : <Pause />}
                        {onHold ? t.resume : t.pause}
                      </button>
                      <button
                        className="kg-button muted"
                        aria-pressed={trip.slow}
                        onClick={() => change('slow')}
                      >
                        <TrafficCone />
                        {t.slow}
                      </button>
                    </fieldset>
                    <button
                      className="kg-button muted"
                      aria-pressed={!!trip.lost}
                      onClick={() => change('signal')}
                    >
                      {trip.lost ? <RadioTower /> : <WifiOff />}
                      {trip.lost ? t.restore : t.lost}
                    </button>
                  </>
                )}
                {confirm && !arrived ? (
                  <div className="kg-confirm">
                    <p>{t.confirm}</p>
                    <div>
                      <button className="kg-button muted" onClick={() => setConfirm(false)}>
                        {s.close}
                      </button>
                      <button className="kg-button red" onClick={() => void save(null)}>
                        {t.end}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    className="kg-button red"
                    onClick={() => (arrived ? void save(null) : setConfirm(true))}
                  >
                    <Square />
                    {t.end}
                  </button>
                )}
              </>
            )}
          </fieldset>
          {trip && (
            <button className="kg-button muted fill kg-peek" onClick={peek}>
              <Eye />
              {t.preview}
            </button>
          )}
        </div>
      </aside>
      <div className="kg-pane">
        <Detail bus={bus} v={v} crew ready={!trip} />
      </div>
    </div>
  )
}
