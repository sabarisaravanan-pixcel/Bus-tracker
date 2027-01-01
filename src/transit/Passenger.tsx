import { useEffect, useRef, useState } from 'react'
import {
  BusFront,
  Search,
  ArrowDownUp,
  X,
  TicketCheck,
  MapPinned,
  ChevronLeft,
  LogOut,
  Clock3,
  LocateFixed,
  List,
  Radio,
} from 'lucide-react'
import { indices, matching, upcoming, clock, type Bus } from './engine.ts'
import { fare, ids, stopName, terminals } from './network.ts'
import { useRelay, type Service } from './useService.ts'
import { Detail, StopPicker, Status, Backup, remaining, type View } from './Detail'
import { paints } from '../bus/paints.ts'

function BusRow({
  bus,
  selected,
  from,
  to,
  v,
  onClick,
}: {
  bus: Bus
  selected: boolean
  from: string
  to: string
  v: View
  onClick: () => void
}) {
  const { line } = bus,
    { t, locale } = v
  const { board, exit } = indices(bus, from, to)
  const i = from ? board : bus.state === 'waiting' ? 0 : bus.next
  const price = fare(line, from ? board : 0, exit)
  return (
    <button className="kg-row" aria-pressed={selected} onClick={onClick}>
      <div className="kg-row-top">
        <strong className={'kg-number paint' + bus.paint}>{line.no}</strong>
        <span>{bus.reg}</span>
        <b>
          {bus.overdue
            ? t.due
            : bus.state === 'offline' || bus.atEnd
              ? t[bus.state]
              : remaining(bus.eta[i], v)}
        </b>
      </div>
      <div className="kg-row-main">
        <div>
          <strong>
            {stopName(line.from, locale)} <span>–</span> {stopName(line.to, locale)}
          </strong>
          <p>
            {t.via} {stopName(line.via, locale)}
            {price !== null ? ' · ₹' + price : ''}
          </p>
        </div>
        <img alt="" src={'/bus/' + paints[bus.paint].id + '.webp'} />
      </div>
      <div className="kg-row-end">
        <Status bus={bus} t={t} />
        {bus.custom ? (
          <span>
            <Radio size={14} />
            {stopName(line.stops[i], locale)} · {bus.rate}×
          </span>
        ) : (
          <span>
            <Clock3 size={14} />
            {stopName(line.stops[i], locale)} {bus.eta[i] !== null ? clock(bus.eta[i]!) : ''}
          </span>
        )}
      </div>
    </button>
  )
}

function Ride({
  bus,
  board,
  exit,
  v,
  service,
  relayAllowed,
}: {
  bus: Bus
  board: number
  exit: number
  v: View
  service: Service
  relayAllowed: boolean
}) {
  const [riding, ride] = useState(false)
  const { t, locale } = v
  const active = riding && upcoming(bus, exit) && !bus.atEnd
  const canRelay = relayAllowed && active && bus.custom && bus.state !== 'waiting'
  const [relay, toggle] = useRelay(canRelay ? bus.id : undefined, service.sync)
  const reached = bus.current >= exit
  const destination = stopName(bus.line.stops[exit], locale)
  return (
    <Detail
      bus={bus}
      v={v}
      board={board}
      exit={exit}
      action={
        <div className="kg-ride">
          <div className="kg-ride-line">
            <div>
              <strong>
                {reached ? t.arrived : active ? t.to : upcoming(bus, board) ? t.from : t.passed}
              </strong>
              <p>
                {reached || active
                  ? destination + (bus.eta[exit] && !reached ? ' · ' + remaining(bus.eta[exit], v) : '')
                  : stopName(bus.line.stops[board], locale)}
              </p>
            </div>
            {!reached && (
              <button
                className={'kg-button ' + (active ? 'muted' : '')}
                onClick={() => {
                  ride(!active)
                  toggle(false)
                }}
              >
                {active ? <LogOut /> : <TicketCheck />}
                {active ? t.exit : t.onboard}
              </button>
            )}
          </div>
          {canRelay && <Backup t={t} enabled={relay} change={toggle} />}
        </div>
      }
    />
  )
}

export function Passenger({ v, service, preview }: { v: View; service: Service; preview: boolean }) {
  const [from, setFrom] = useState(''),
    [to, setTo] = useState(''),
    [query, search] = useState('')
  const { t, locale } = v
  const [chosen, choose] = useState('')
  const [mobile, detail] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const [limit, more] = useState(12)
  const ordered = [
    ...terminals,
    ...ids.filter((s) => !terminals.includes(s)).sort((a, b) => stopName(a).localeCompare(stopName(b))),
  ]
  const buses = matching(service.fleet, from, to, query)
  const fixed = service.fleet.find((b) => b.id === chosen)
  const selected = mobile && chosen && !fixed ? undefined : (fixed ?? buses[0])
  useEffect(() => {
    if (mobile && chosen && !fixed) {
      detail(false)
      choose('')
    }
  }, [fixed?.id, mobile, chosen])
  const selectable =
    selected && !buses.slice(0, limit).some((b) => b.id === selected.id)
      ? [selected, ...buses.filter((b) => b.id !== selected.id)]
      : buses
  function reset() {
    choose('')
    detail(false)
    more(12)
    if (list.current) list.current.scrollTop = 0
    if (pane.current) pane.current.scrollTop = 0
  }
  function clear() {
    reset()
    setFrom('')
    setTo('')
    search('')
  }
  function show(bus: Bus) {
    choose(bus.id)
    detail(true)
    if (pane.current) pane.current.scrollTop = 0
    if (matchMedia('(max-width: 840px)').matches) window.scrollTo(0, 0)
  }
  useEffect(() => {
    if (
      (!chosen || !service.fleet.some((b) => b.id === chosen)) &&
      selected &&
      (service.data.now || service.failed)
    )
      choose(selected.id)
  }, [chosen, selected?.id, !!service.data.now, service.failed])
  const fromOptions = ordered.filter((x) => x !== to)
  const toOptions = ordered.filter((x) => x !== from)
  const board = selected ? Math.max(0, selected.line.stops.indexOf(from)) : 0
  const exit = selected ? (to ? selected.line.stops.indexOf(to) : selected.line.stops.length - 1) : 0
  return (
    <div className={'kg-layout kg-pass ' + (mobile && selected ? 'kg-single' : '')}>
      <aside className="kg-side">
        <section className="kg-find">
          <div className="kg-side-head">
            <h1>{t.find}</h1>
            {(from || to || query) && (
              <button className="kg-link" onClick={clear}>
                {t.clear}
              </button>
            )}
          </div>
          <div className="kg-pair">
            <StopPicker
              label={t.from}
              locale={locale}
              items={fromOptions}
              value={from}
              any={t.any}
              onChange={(s) => {
                reset()
                setFrom(s)
              }}
            />
            <button
              className="kg-swap"
              aria-label={t.swap}
              title={t.swap}
              onClick={() => {
                reset()
                setFrom(to)
                setTo(from)
              }}
            >
              <ArrowDownUp size={18} />
            </button>
            <StopPicker
              label={t.to}
              locale={locale}
              items={toOptions}
              value={to}
              any={t.any}
              onChange={(s) => {
                reset()
                setTo(s)
              }}
            />
          </div>
          <div className="kg-query">
            <Search size={18} />
            <input
              type="text"
              aria-label={t.number}
              placeholder={t.number}
              value={query}
              onChange={(e) => {
                reset()
                search(e.target.value)
              }}
            />
            {query && (
              <button
                aria-label={t.clear}
                onClick={() => {
                  reset()
                  search('')
                }}
              >
                <X size={18} />
              </button>
            )}
          </div>
          <div className="kg-total">
            <h2>
              <BusFront size={17} />
              {t.buses} <span>{selectable.length}</span>
            </h2>
            <small>{t.city}</small>
          </div>
        </section>
        <div className="kg-results" ref={list}>
          {selectable.slice(0, limit).map((b) => (
            <BusRow
              key={b.id}
              bus={b}
              from={from}
              to={to}
              selected={b === selected}
              v={v}
              onClick={() => show(b)}
            />
          ))}
          {selectable.length > limit && (
            <button className="kg-button muted fill" onClick={() => more(selectable.length)}>
              <List />
              {t.buses} · +{selectable.length - limit}
            </button>
          )}
          {!selected && (
            <div className="kg-empty">
              <MapPinned />
              <strong>{t.none}</strong>
              <button className="kg-button muted" onClick={clear}>
                {t.clear}
              </button>
            </div>
          )}
        </div>
      </aside>
      <div className="kg-pane" ref={pane}>
        <button
          className="kg-back"
          onClick={() => {
            detail(false)
            window.scrollTo(0, 0)
          }}
        >
          <ChevronLeft size={18} />
          {t.buses}
        </button>
        {selected ? (
          <Ride
            key={selected.id + '-' + board + '-' + exit}
            bus={selected}
            board={board}
            exit={exit}
            v={v}
            service={service}
            relayAllowed={!preview}
          />
        ) : (
          <div className="kg-empty">
            <LocateFixed />
            <h2>{t.find}</h2>
            <p>{t.none}</p>
          </div>
        )}
      </div>
    </div>
  )
}
