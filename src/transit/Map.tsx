import { memo, useEffect, useState, useRef } from 'react'
import {
  BusFront,
  Crosshair,
  Minus,
  Plus,
  Radio,
  SatelliteDish,
  WifiOff,
  Map as MapIcon,
} from 'lucide-react'
import { clock, type Bus } from './engine.ts'
import { coord, stopName, routes } from './network.ts'
import type { Locale } from '../i18n.ts'
import type { Labels } from './labels.ts'

const streets = [
  'M-510 90 L-63 85 Q50 99 92 260 L129 359 123 422 146 480 198 603 290 880',
  'M-120 445 L88 370 129 359 217 337 308 366 440 348 553 368 661 386 768 406 880 408 1001 427 1320 587',
  'M-200 338 L80 308 177 270 304 241 416 222 466 198 560 166 667 178 827 174 1324 162',
  'M-140 164 L64 158 161 194 291 180 296 92 405 -138',
  'M55 -128 L114 61 161 194 217 337 283 443 319 557 352 920',
  'M-100 573 L146 480 280 454 430 460 Q559 458 609 505 L806 530 880 408 847 295 827 174 752 -88',
  'M537 -120 L478 89 416 222 393 282 440 348 493 543 540 714',
  'M557 767 Q601 611 553 368 L570 301 560 166 643 -159',
  'M0 767 Q90 567 146 480 L248 445 295 423 308 366 304 241 291 180 296 92 238 -197',
  'M1105 634 L880 408 666 288 667 178 693 74 820 -29',
  'M-222 -20 L296 92 386 131 466 198 564 287 656 311 847 295 1100 316',
  'M-452 210 L45 206 92 260 217 337 334 284 393 282 566 323 661 386 708 512 684 761',
  'M1307 -196 L1053 108 959 225 880 408 1003 746',
  'M-120 555 L123 422 234 399 308 366 393 282 456 290 790 330 854 341 1111 416',
  'M-131 -124 Q-16 194 79 68 L136 31 403 4 478 89 669 66 828 7 1351 -11',
]
const Town = memo(function Town() {
  return (
    <g aria-hidden="true">
      <defs>
        <pattern
          id="blocks"
          width="115"
          height="91"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-16)"
        >
          <path
            d="M0 1H115M1 0V91M24 0V91M24 24H90V0M24 63H115M53 24V91M0 42H53M90 24V63M67 0V24M66 63V91M0 74H24"
            fill="none"
            stroke="#253953"
            strokeWidth="1.8"
          />
          <path
            d="M10 0V42M90 40H115M39 0V24M24 80H53M78 63V91M53 30H90M65 63V31M53 51H90"
            fill="none"
            stroke="#1e314b"
            strokeWidth="1.3"
          />
          <path d="M54 1h11v21H54zM2 44h20v16H2zM93 41h19v20H93z" fill="#21364c" />
        </pattern>
        <pattern
          id="north"
          width="102"
          height="84"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(14)"
        >
          <path
            d="M1 0V84M0 1H102M18 0V63H102M42 0V84M0 42H82M62 21V63M0 21H102M82 0V84M42 74H82"
            fill="none"
            stroke="#233853"
            strokeWidth="1.7"
          />
        </pattern>
        <linearGradient id="reservoir" x2="1" y2="1">
          <stop stopColor="#11486a" />
          <stop offset="1" stopColor="#10385e" />
        </linearGradient>
      </defs>
      <rect x="-1800" y="-1200" width="4300" height="3200" fill="#162941" />
      <rect x="-1800" y="-1200" width="4300" height="3200" fill="url(#blocks)" />
      <path fill="#14253d" d="M-300 314L216 339L553 368 867 409 1500 514 1500 -600 -300 -600Z" />
      <path fill="url(#north)" d="M-300 314L216 339L553 368 867 409 1500 514 1500 -600 -300 -600Z" />
      <path
        d="M327 206l35 7 -13 49 -33 -12zM565 204l45 -19 45 30 -12 55 -58 -18zM-19 345l62 -13L61 380l-83 21zM237 47l27 -14 16 43 -34 9zM928 53l-32 93 81 -3 32 -77zM178 544L248 519 249 630 211 625z"
        fill="#194044"
      />
      <path
        d="M-330 601Q-3 565 63 524T372 504T625 493T866 570T1211 521"
        stroke="#15416c"
        strokeWidth="12"
        fill="none"
      />
      <path
        d="M0 491q12 -16 35 -8l69 -24 27 51 -20 36 -56 -2 -47 -32Z M312 411Q320 377 357 382L398 398Q438 405 426 438L354 433Q326 427 312 411 M719 461L780 435Q852 423 843 454L823 494Q796 532 746 504Z M262 -43L321 -71 349 4 309 39 287 16Z"
        fill="url(#reservoir)"
        stroke="#225275"
        strokeWidth="2"
      />
      <g fill="none" strokeLinejoin="round">
        {streets.map((d, i) => (
          <path d={d} key={i} stroke="#111e32" strokeWidth={i <= 2 ? 10 : 7} />
        ))}
        {streets.map((d, i) => (
          <path d={d} key={i} stroke={i <= 2 ? '#354968' : '#2b405e'} strokeWidth={i <= 2 ? 5.8 : 3.8} />
        ))}
        {routes
          .filter((x) => !x.reverse)
          .map((l) => (
            <polyline
              key={l.id}
              points={l.stops.map(coord).join(' ')}
              stroke="#354966"
              strokeWidth="4"
            />
          ))}
        <path
          d="M170 -200L180 61Q223 161 197 231L217 337Q273 443 411 356 Q611 269 777 245L923 188 1227 105"
          stroke="#0c192d"
          strokeWidth="5"
        />
        <path
          d="M170 -200L180 61Q223 161 197 231L217 337Q273 443 411 356 Q611 269 777 245L923 188 1227 105"
          stroke="#42516a"
          strokeDasharray="5 5"
          strokeWidth="2.5"
        />
      </g>
      <g fill="#73869f" fontSize="14" letterSpacing="1.5" fontWeight="600" textAnchor="middle">
        <text x="97" y="118">
          R.S. PURAM
        </text>
        <text x="372" y="23">
          TATABAD
        </text>
        <text x="326" y="310">
          GOPALAPURAM
        </text>
        <text x="723" y="260">
          UPPILIPALAYAM
        </text>
        <text x="576" y="467">
          NANJUNDAPURAM
        </text>
        <text x="733" y="74">
          PEELAMEDU
        </text>
        <text x="184" y="580">
          KUNIAMUTHUR
        </text>
        <text x="975" y="357">
          ONDIPUDUR
        </text>
      </g>
    </g>
  )
})

export function TripMap({
  bus,
  locale,
  t,
  ready = false,
}: {
  bus: Bus
  locale: Locale
  t: Labels
  ready?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [dims, size] = useState([0, 0])
  const [zoom, magnify] = useState(1)
  const [focus, select] = useState<number | null>(null)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      size([entry.contentRect.width, entry.contentRect.height]),
    )
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  const [w, h] = dims
  const { line, current, next, part } = bus
  const points = line.stops.map(coord)
  const xs = points.map((a) => a[0]),
    ys = points.map((a) => a[1])
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys)
  const k =
    Math.max(0.13, Math.min((w - (w < 550 ? 118 : 180)) / (maxX - minX), (h - 148) / (maxY - minY))) *
    zoom
  const bx = xs[current] + (xs[next] - xs[current]) * part
  const by = ys[current] + (ys[next] - ys[current]) * part
  const centre = zoom > 1
  const tx = w / 2 - (centre ? bx : (minX + maxX) / 2) * k - (w < 500 ? 10 : 0)
  const ty = h / 2 + 10 - (centre ? by : (minY + maxY) / 2) * k
  const x = (i: number) => xs[i] * k + tx,
    y = (i: number) => ys[i] * k + ty
  const px = bx * k + tx,
    py = by * k + ty
  const path = points.map((_, i) => [x(i), y(i)]).join(' ')
  const n = points.length - 1
  const seen =
    points
      .slice(0, current + 1)
      .map((_, i) => [x(i), y(i)])
      .join(' ') +
    ' ' +
    px +
    ',' +
    py
  const live = bus.state !== 'offline'
  const Gps = live ? (bus.source === 'backup' ? Radio : SatelliteDish) : WifiOff
  const names = [0, n, ...(w >= 600 ? [next, Math.floor(n * 0.55), 2] : [next])].filter(
    (v, i, a) => v <= n && a.indexOf(v) === i,
  )
  const labels: { text: string; x: number; y: number }[] = []
  for (const i of names) {
    const text = stopName(line.stops[i], locale)
    const width = Math.min(165, text.length * (locale === 'ta' ? 10 : 7.8) + 15)
    const xx = Math.max(width / 2 + 5, Math.min(w - width / 2 - 8 - (x(i) > w - 105 ? 35 : 0), x(i)))
    const upward = y(i) < h * 0.5
    const yy = y(i) + (upward ? -24 : 25)
    const dy = Math.abs(px - xx) < width / 2 + 18 && yy < py + 9 && yy > py - 76 ? py + 27 : yy
    if (labels.some((a) => Math.abs(a.x - xx) < width + 20 && Math.abs(a.y - dy) < 28)) continue
    labels.push({ text, x: xx, y: dy })
  }
  return (
    <div className="kg-map" ref={ref}>
      <svg
        width="100%"
        height="100%"
        aria-label={t.map + ' · ' + line.no}
        role="img"
        onClick={() => select(null)}
      >
        <g transform={'translate(' + tx + ' ' + ty + ') scale(' + k + ')'}>
          <Town />
        </g>
        <g strokeLinejoin="round" strokeLinecap="round" fill="none">
          <polyline points={path} stroke="#05152c" strokeWidth="12" />
          <polyline points={path} stroke="#2fb2ff" strokeWidth="10" opacity=".42" />
          <polyline points={path} stroke="#67e6ff" strokeWidth="5" />
          {!ready && (
            <>
              <polyline points={seen} stroke="#415a80" strokeWidth="7" />
              <polyline points={seen} stroke="#96a6c3" strokeWidth="3" strokeDasharray="4 7" />
            </>
          )}
        </g>
        {points.map((_, i) => (
          <circle
            key={i}
            cx={x(i)}
            cy={y(i)}
            r={i === 0 || i === n ? 8 : 5.3}
            fill={i === 0 ? '#66f3bd' : i === n ? '#ffb35d' : i < next ? '#95a2b7' : '#edffff'}
            stroke="#10273d"
            strokeWidth="3"
          />
        ))}
        {labels.map((l) => (
          <text
            key={l.text}
            x={l.x}
            y={l.y + 4}
            textAnchor="middle"
            fontSize={locale === 'ta' ? 13 : 14}
            fontWeight="650"
            fill="#fff"
            stroke="#12243d"
            strokeWidth="5"
            strokeLinejoin="round"
            paintOrder="stroke"
          >
            {l.text}
          </text>
        ))}
      </svg>
      <div className="kg-map-status">
        <Gps size={15} />
        {ready
          ? t.map
          : !live
            ? t.last + ' · ' + clock(bus.seen)
            : bus.source === 'auto'
              ? t.signal
              : bus.source === 'backup'
                ? t.rider
                : t.device}
      </div>
      {points.map((_, i) => (
        <button
          key={i}
          className="kg-hit"
          style={{ left: x(i), top: y(i) }}
          aria-label={stopName(line.stops[i], locale)}
          onClick={() => select(i === focus ? null : i)}
        />
      ))}
      {w > 0 && (
        <div
          className={'kg-pin ' + (bus.state === 'moving' ? 'rolling ' : '') + (!live ? 'lost' : '')}
          style={{ left: px, top: py }}
        >
          <i />
          <b>
            <BusFront size={20} />
          </b>
        </div>
      )}
      {focus !== null && (
        <button
          className="kg-pop"
          style={{ left: Math.max(84, Math.min(w - 88, x(focus))), top: Math.max(55, y(focus) - 22) }}
          onClick={() => select(null)}
        >
          {stopName(line.stops[focus], locale)}{' '}
          {!ready &&
            (bus.eta[focus] !== null ? clock(bus.eta[focus]!) : live && !bus.overdue ? t.passed : '—')}
        </button>
      )}
      <div className="kg-zoom">
        <button disabled={zoom >= 3} aria-label="+" onClick={() => magnify(Math.min(3, zoom + 0.5))}>
          <Plus />
        </button>
        <button disabled={zoom <= 1} aria-label="−" onClick={() => magnify(Math.max(1, zoom - 0.5))}>
          <Minus />
        </button>
        <button
          title={centre ? t.map : t.centre}
          aria-label={centre ? t.map : t.centre}
          onClick={() => magnify(centre ? 1 : 2.3)}
        >
          {centre ? <MapIcon /> : <Crosshair />}
        </button>
      </div>
      <small>
        {t.map} · {t.city}
      </small>
    </div>
  )
}
