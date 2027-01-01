import { useRef, useState, type ReactNode } from 'react'
import {
  BusFront,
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
import { clock, minsTo, upcoming, type Bus } from './engine.ts'
import { stopName, fare } from './network.ts'
import type { Labels } from './labels.ts'

export type View = { locale: Locale; t: Labels; now: number }
export function remaining(target: number | null, v: View) {
  const min = minsTo(target, v.now)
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
        const cost = fare(line, start, i)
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
            <span>{cost === null ? '—' : '₹' + cost}</span>
          </div>
        )
      })}
      <p className="kg-note">
        <Info size={14} />
        {t.data}
      </p>
    </section>
  )
}

export function Detail({
  bus,
  v,
  crew = false,
  ready = false,
  board = 0,
  exit = bus.line.stops.length - 1,
  action,
}: {
  bus: Bus
  v: View
  crew?: boolean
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
  const focus = bus.state === 'waiting' && (board === 0 || crew) ? 0 : crew || missed ? exit : board
  const eta = bus.eta[focus]
  const price = fare(line, board, exit)
  const waiting = bus.state === 'waiting'
  const estimate = useRef<HTMLDialogElement>(null)
  const lang = translations[locale]
  return (
    <div className="kg-detail">
      <div className="kg-banner">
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
            {line.km.reduce((s, n) => s + n, 0).toFixed(1)} km
          </p>
        </div>
        <img src={'/bus/' + paints[bus.paint].id + '.webp'} alt="" draggable={false} />
      </div>
      <TripMap key={line.id} bus={bus} locale={locale} t={t} ready={ready} />
      <div className="kg-well">
        <div className="kg-metrics">
          <div>
            <span>
              <Navigation />
              {ready ? t.from : terminal ? t.arrived : waiting ? t.stand : t.next}
            </span>
            <strong>{name(ready || waiting ? 0 : bus.next)}</strong>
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
            <strong className="kg-cost">{price === null ? '—' : '₹' + price}</strong>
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
          <span style={{ width: (100 * (bus.current + bus.part)) / (line.stops.length - 1) + '%' }} />
        </div>
        {action}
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
          <p>
            k-NN · {t.sim} · {bus.rate}×
          </p>
        </section>
      </dialog>
      <Itinerary key={line.id} bus={bus} v={v} crew={crew} ready={ready} board={board} exit={exit} />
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
