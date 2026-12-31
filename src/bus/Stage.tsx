import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronLeft, ChevronRight, Maximize, Minimize, Pause, Play } from 'lucide-react'
import type { Copy } from '../i18n.ts'
import { busIndex, paints, swipeDirection } from './paints.ts'

export function Stage({ t, expanded, toggle }: { t: Copy; expanded: boolean; toggle: () => void }) {
  const stage = useRef<HTMLElement>(null)
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)
  const [paint, setPaint] = useState(0)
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
    if (!playing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setPaint((i) => busIndex(i + 1))
    }, 4500)
    return () => window.clearInterval(timer)
  }, [playing])

  function show(index: number) {
    setPlaying(false)
    setPaint(busIndex(index))
  }
  const playText = playing ? t.pause : t.play
  const viewText = expanded ? t.exit : t.expand
  return (
    <section ref={stage} className="stage" aria-label={t.bus}>
      <div className="city-type" aria-hidden="true" data-label="Kovai">
        Kovai
      </div>
      <div
        className="vehicle"
        tabIndex={0}
        role="slider"
        aria-label={t.color}
        aria-valuemin={1}
        aria-valuemax={paints.length}
        aria-valuenow={paint + 1}
        aria-valuetext={t.colors[paint]}
        onKeyDown={(e) => {
          switch (e.key) {
            case 'ArrowLeft':
            case 'ArrowDown':
              show(paint - 1)
              break
            case 'ArrowRight':
            case 'ArrowUp':
              show(paint + 1)
              break
            case 'Home':
              show(0)
              break
            case 'End':
              show(paints.length - 1)
              break
            default:
              return
          }
          e.preventDefault()
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerUp={(e) => {
          const start = swipe.current
          if (!start || start.id !== e.pointerId) return
          swipe.current = null
          const step = swipeDirection(e.clientX - start.x, e.clientY - start.y)
          if (step) show(paint + step)
        }}
        onLostPointerCapture={() => {
          swipe.current = null
        }}
      >
        {paints.map(({ id, width, height }, i) => (
          <div
            key={id}
            className={'bus-shot ' + id}
            style={{ '--aspect': width / height } as CSSProperties}
            aria-hidden={paint !== i}
          >
            <img
              src={'/bus/' + id + '.webp'}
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
          <button aria-label={t.previous} title={t.previous} onClick={() => show(paint - 1)}>
            <ChevronLeft />
          </button>
          <span aria-live={playing ? 'off' : 'polite'}>{t.colors[paint]}</span>
          <button aria-label={t.next} title={t.next} onClick={() => show(paint + 1)}>
            <ChevronRight />
          </button>
        </div>
        <div className="tools flex items-center justify-end">
          <button
            className="round"
            aria-label={playText}
            title={playText}
            onClick={() => setPlaying(!playing)}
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
