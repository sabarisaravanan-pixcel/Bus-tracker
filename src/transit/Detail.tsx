import { useRef, useState, type ReactNode } from 'react'
import {
  BusFront,
  Armchair,
  PersonStanding,
  Clock3,
  IndianRupee,
  Navigation,
  MapPin,
  Milestone,
  ChevronDown,
  Radio,
  Check,
  Info,
  X,
} from 'lucide-react'
import { paints } from '../bus/paints.ts'
import { translations, type Locale } from '../i18n.ts'
import { TripMap } from './Map'
import { clock, minsTo, midnight, dayBoard, upcoming, type Bus } from './engine.ts'
import { stopName, fare, distance, classes } from './network.ts'
import type { Labels } from './labels.ts'

export type View = { locale: Locale; t: Labels; now: number }
export function remaining(target: number | null, v: View) {
  const min = minsTo(target, v.now)
  if (target !== null && midnight(target) > midnight(v.now)) return v.t.tomorrow + ' ' + clock(target)
  if (target !== null && min && min <= 5) {
    const sec = Math.ceil((target - v.now) / 1000)
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')
  }
  return min === null ? '—' : min === 0 ? v.t.now : min + ' ' + v.t.min
}
export function Status({ bus, t, ready }: { bus: Bus; t: Labels; ready?: boolean }) {
  return (
    <span className={'kg-state ' + bus.state}>
      <i />
      {ready ? t.ready : t[bus.state]}
    </span>
  )
}
export function StopPicker({
  items,
  label,
  locale,
  value,
  onChange,
  any,
}: {
  items: string[]
  label: string
  locale: Locale
  value: string
  onChange: (value: string) => void
  any?: string
}) {
  return (
    <label className="kg-choice">
      <span>{label}</span>
      <div>
        <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
          {any && <option value="">{any}</option>}
          {items.map((id) => (
            <option key={id} value={id}>
              {stopName(id, locale)}
            </option>
          ))}
        </select>
        <ChevronDown size={17} />
      </div>
    </label>
  )
}

function Itinerary({
  bus,
  v,
  board,
  exit,
  ready,
  crew,
}: {
  bus: Bus
  v: View
  board: number
  exit: number
  ready: boolean
  crew: boolean
}) {
  const { line } = bus,
    { locale, t } = v
  const [chargeFrom, choose] = useState(0)
  const start = crew ? chargeFrom : board
  return (
    <section className="kg-stops">
      <div className="kg-stop-title">
        <h2>
          <Milestone />
          {t.stops}
          <span>{line.stops.length}</span>
        </h2>
        {crew && (
          <StopPicker
            items={line.stops.slice(0, -1)}
            value={line.stops[start]}
            label={t.from}
            locale={locale}
            onChange={(id) => choose(line.stops.indexOf(id))}
          />
        )}
      </div>
      <div className="kg-stops-row titles">
        <span>{t.stop}</span>
        <span>{t.time} · IST</span>
        <span>{t.fare}</span>
      </div>
      {line.stops.map((id, i) => {
        const passed = !ready && !upcoming(bus, i),
          next = !ready && i === bus.next && !bus.atEnd
        const cost = fare(line, start, i, bus.kind)
        const eta = bus.eta[i]
        const desc = i === start ? t.from : i === exit ? t.to : ''
        return (
          <div
            className={
              'kg-stops-row ' +
              (next ? 'nearest ' : '') +
              (passed ? 'past ' : '') +
              (desc ? 'endpoint ' : '') +
              (i === line.stops.length - 1 ? 'last' : '')
            }
            key={id}
          >
            <div className="kg-station">
              <i />
              {stopName(id, locale)}
              {desc && <small>{desc}</small>}
            </div>
            <div>
              {passed ? t.passed : eta === null ? '—' : clock(eta)}
              {next && !bus.overdue && <small>{t.next}</small>}
            </div>
            <span>{cost === null ? '—' : '≈ ₹' + cost}</span>
          </div>
        )
      })}
      <p className="kg-note">
        <Info size={14} />
        {t.estimateFare}
      </p>
    </section>
  )
}

export function Detail({
  bus,
  v,
  crew = false,
  riding = false,
  ready = false,
  board = 0,
  exit = bus.line.stops.length - 1,
  action,
}: {
  bus: Bus
  v: View
  crew?: boolean
  riding?: boolean
  ready?: boolean
  board?: number
  exit?: number
  action?: ReactNode
}) {
  const { line } = bus,
    { locale, t } = v
  const name = (i: number) => stopName(line.stops[i], locale)
  const missed = !upcoming(bus, board)
  const terminal = bus.atEnd
  const focus =
    riding && bus.state !== 'waiting'
      ? exit
      : bus.state === 'waiting' && (board === 0 || crew)
        ? 0
        : crew || missed
          ? exit
          : board
  const eta = bus.eta[focus]
  const price = fare(line, board, exit, bus.kind)
  const waiting = bus.state === 'waiting'
  const estimate = useRef<HTMLDialogElement>(null)
  const lang = translations[locale]
  const [schedule, showSchedule] = useState(false)
  const moving = !ready && bus.state === 'moving'
  const legMeters = terminal ? 0 : Math.round((1 - bus.part) * (line.km[bus.current] ?? 0) * 1000)
  const done = distance(line, 0, bus.next) - legMeters
  const total = distance(line, 0, line.stops.length - 1)
  const rideDistance = distance(line, board, exit)
  const toGo = Math.max(0, distance(line, 0, exit) - done)
  return (
    <div className="kg-detail">
      <div
        className={
          'kg-banner ' +
          (moving ? 'kg-driving ' : '') +
          (bus.paint === 2 ? 'kg-left ' : '') +
          (riding ? 'kg-riding' : '')
        }
      >
        <div className="kg-hero-text">
          <div className="kg-kicker">
            <b className={'kg-number paint' + bus.paint}>{line.no}</b>
            <span>{bus.reg}</span>
            <Status bus={bus} ready={ready} t={t} />
          </div>
          <h1>
            {name(0)} <span>–</span> {name(line.stops.length - 1)}
          </h1>
          <p>
            {t.via} {stopName(line.via, locale)}
            <span>·</span>
            {(total / 1000).toFixed(1)} km <span>·</span>
            {t[bus.kind]}
          </p>
        </div>
        <div className="kg-lane" aria-hidden="true" />
        {riding && (
          <div className="kg-boarding" aria-hidden="true">
            <PersonStanding />
            <Armchair />
          </div>
        )}
        <img src={'/bus/' + paints[bus.paint].id + '.webp?v=kovai6'} alt="" draggable={false} />
      </div>
      {riding && (
        <div className="kg-leg">
          <span>{name(board)}</span>
          <div className="kg-rail">
            <span style={{ width: 100 * (1 - Math.min(1, toGo / rideDistance)) + '%' }}>
              <BusFront size={22} />
            </span>
          </div>
          <span>
            {name(exit)} <b>{(toGo / 1000).toFixed(2)} km</b>
          </span>
        </div>
      )}
      <TripMap key={'map-' + line.id} bus={bus} locale={locale} t={t} ready={ready} />
      <div className="kg-well">
        <div className="kg-metrics">
          <div>
            <span>
              <Navigation />
              {ready ? t.from : terminal ? t.arrived : waiting ? t.stand : t.next}
            </span>
            <strong>{name(ready || waiting ? 0 : bus.next)}</strong>
            {moving && <small className="kg-meters">{legMeters.toLocaleString('en-IN')} m</small>}
          </div>
          <div>
            <span>
              <Clock3 />
              {waiting && focus === 0 ? t.leaves : t.time}
              <button
                className="kg-eta-help"
                title={t.estimate}
                aria-label={t.estimate}
                onClick={() => estimate.current?.showModal()}
              >
                <Info />
              </button>
            </span>
            <strong>
              {bus.overdue ? t.due : eta === null ? '—' : clock(eta)}{' '}
              {!ready && eta !== null && <em>{remaining(eta, v)}</em>}
            </strong>
            <small>{name(focus)}</small>
          </div>
          <div>
            <span>
              <IndianRupee />
              {t.fare}
            </span>
            <strong className="kg-cost">{price === null ? '—' : '≈ ₹' + price}</strong>
            <small>
              {t[bus.kind]} · {(distance(line, board, exit) / 1000).toFixed(1)} km
            </small>
          </div>
        </div>
        <div className="kg-speed">
          <span>
            <BusFront size={17} />
            {bus.state === 'offline' ? '—' : ready ? 0 : bus.kmh} km/h
          </span>
          <span>
            <MapPin size={16} />
            {ready ? name(0) : name(bus.current)}
            {bus.slow ? ' · ' + t.slow : ''}
            {bus.rate !== 1 ? ' · ' + bus.rate + '×' : ''}
          </span>
          <b>
            {bus.current + 1} / {line.stops.length}
          </b>
        </div>
        <div className="kg-progress">
          <span style={{ width: (100 * Math.max(0, done)) / total + '%' }} />
        </div>
        {action}
        <details className="kg-timetable" onToggle={(e) => showSchedule(e.currentTarget.open)}>
          <summary>
            <Clock3 size={16} />
            {t.timetable} · {line.no} · {name(board)} <ChevronDown size={16} />
          </summary>
          {schedule && (
            <>
              <p>
                {line.no} · {name(board)} → {name(exit)} · IST
              </p>
              <p>{t.data}</p>
              <div className="kg-slots">
                {dayBoard(line, board, v.now).map(({ at, kind }, i) => (
                  <span key={i} className={at < v.now ? 'past' : ''}>
                    {clock(at)}
                    <small>
                      {t[kind]} · ≈ ₹{fare(line, board, exit, kind)}
                    </small>
                  </span>
                ))}
              </div>
            </>
          )}
        </details>
      </div>
      <dialog
        ref={estimate}
        onClick={(e) => {
          if (e.target === estimate.current) estimate.current?.close()
        }}
      >
        <section>
          <div className="flex items-center justify-between gap-2">
            <h2>{t.estimate}</h2>
            <button className="round" aria-label={lang.close} onClick={() => estimate.current?.close()}>
              <X />
            </button>
          </div>
          <p>{t.data}</p>
          <p>{t.explain}</p>
          <p>{t.estimateFare}</p>
          <p>
            {name(board)} → {name(exit)}
          </p>
          {classes.map((kind) => (
            <p key={kind}>
              {t[kind]} · ≈ ₹{fare(line, board, exit, kind)}
            </p>
          ))}
          <p>
            k-NN · {t.sim} · {bus.rate}×
          </p>
        </section>
      </dialog>
      <Itinerary
        key={'stops-' + line.id}
        bus={bus}
        v={v}
        crew={crew}
        ready={ready}
        board={board}
        exit={exit}
      />
    </div>
  )
}
export function Backup({
  t,
  enabled,
  change,
}: {
  t: Labels
  enabled: boolean
  change: (next: boolean) => void
}) {
  return (
    <div className="kg-backup">
      <div>
        <strong>
          <Radio size={17} />
          {t.rider}
        </strong>
        <p>{t.privacy}</p>
      </div>
      <button
        className="kg-switch"
        role="switch"
        aria-label={t.rider}
        aria-checked={enabled}
        onClick={() => change(!enabled)}
      >
        <i>{enabled && <Check size={13} />}</i>
      </button>
    </div>
  )
}
