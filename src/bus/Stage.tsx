import { useEffect, useRef, useState, type CSSProperties } from 'react'
import {
  Check,
  RotateCcw,
  Rotate3d,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Pause,
  Play,
} from 'lucide-react'
import type { Copy } from '../i18n.ts'
import { paints } from './paints.ts'
import { turntable } from './turntable.ts'

export function Stage({
  t,
  expanded,
  toggle,
  paint,
  setPaint,
}: {
  t: Copy
  expanded: boolean
  toggle: () => void
  paint: number
  setPaint: (value: number) => void
}) {
  const stage = useRef<HTMLElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const view = useRef<ReturnType<typeof turntable> | null>(null)
  const [degrees, setDegrees] = useState(0)
  const [failed, setFailed] = useState(false)
  const [attempt, retry] = useState(0)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const area = stage.current!
    const size = () => area.style.setProperty('--unit', area.clientHeight / 100 + 'px')
    const observer = new ResizeObserver(size)
    observer.observe(area)
    size()
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    setPlaying(false)
    setFailed(false)
    setDegrees(0)
    const engine = turntable(
      scene.current!,
      paint,
      (angle, running) => {
        setDegrees(angle)
        setPlaying(running)
      },
      () => {
        setPlaying(false)
        setFailed(true)
      },
    )
    view.current = engine
    return () => {
      engine.close()
      view.current = null
    }
  }, [paint, attempt])
  function show(i: number) {
    if (i === paint) view.current?.home()
    else setPaint(i)
  }
  const inMotion = degrees !== 0 || playing
  const hint = failed ? t.retry : inMotion ? t.reset : t.rotate
  const playText = playing ? t.pause : t.play
  const viewText = expanded ? t.exit : t.expand
  return (
    <section ref={stage} className="stage" aria-label={t.bus}>
      <div className="city-type" aria-hidden="true" data-label="Kovai">
        Kovai
      </div>
      <div className="kg-traces" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div
        className="vehicle"
        tabIndex={0}
        role="slider"
        aria-label={t.bus + ' · ' + t.colors[paint] + '. ' + t.rotate}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={degrees}
        aria-valuetext={degrees + '°'}
        onKeyDown={(e) => {
          switch (e.key) {
            case 'ArrowLeft':
            case 'ArrowDown':
              view.current?.step(-15)
              break
            case 'ArrowRight':
            case 'ArrowUp':
              view.current?.step(15)
              break
            case 'Home':
              view.current?.home()
              break
            case ' ':
            case 'Enter':
              view.current?.toggle()
              break
            default:
              return
          }
          e.preventDefault()
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          view.current?.start(e.clientX)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) view.current?.move(e.clientX)
        }}
        onPointerUp={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            view.current?.move(e.clientX)
            e.currentTarget.releasePointerCapture(e.pointerId)
            view.current?.release()
          }
        }}
        onLostPointerCapture={() => view.current?.release()}
      >
        <div ref={scene} className="bus-3d" aria-hidden="true" />
        {paints.map(({ id, width, height }, i) => (
          <div
            key={id}
            className={'bus-shot ' + id}
            style={{ '--aspect': width / height } as CSSProperties}
            aria-hidden={paint !== i}
          >
            <img
              src={'/bus/' + id + '.webp?v=kovai6'}
              width={width}
              height={height}
              draggable={false}
              alt={t.colors[i]}
              fetchPriority={i === 0 ? 'high' : 'low'}
            />
          </div>
        ))}
      </div>
      <div className="stage-controls">
        <div className="swatches flex items-center" role="group" aria-label={t.color}>
          {paints.map(({ id, body, trim }, i) => (
            <button
              key={id}
              className="swatch"
              aria-label={t.colors[i]}
              title={t.colors[i]}
              aria-pressed={paint === i}
              onClick={() => show(i)}
            >
              <span style={{ background: 'linear-gradient(155deg,' + body + ' 62%,' + trim + ' 62%)' }}>
                {paint === i && <Check size={13} strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
        <div className="bus-nav">
          <button aria-label={t.turnLeft} title={t.turnLeft} onClick={() => view.current?.step(-30)}>
            <ChevronLeft />
          </button>
          <button
            className="turn-label"
            title={hint}
            aria-label={hint}
            onClick={() => {
              if (failed) retry((v) => v + 1)
              else if (inMotion) view.current?.home()
              else view.current?.step(45)
            }}
          >
            {failed ? (
              t.retry
            ) : inMotion ? (
              <>
                <RotateCcw />
                {degrees}°
              </>
            ) : (
              <>
                <Rotate3d />
                <span className="drag-tip">{t.rotate}</span>
                <span className="drag-short">360°</span>
              </>
            )}
          </button>
          <button aria-label={t.turnRight} title={t.turnRight} onClick={() => view.current?.step(30)}>
            <ChevronRight />
          </button>
        </div>
        <div className="tools flex items-center justify-end">
          <button
            className="round"
            aria-label={playText}
            title={playText}
            onClick={() => (failed ? retry((v) => v + 1) : view.current?.toggle())}
          >
            {playing ? <Pause /> : <Play />}
          </button>
          <button className="round" aria-label={viewText} title={viewText} onClick={toggle}>
            {expanded ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
    </section>
  )
}
