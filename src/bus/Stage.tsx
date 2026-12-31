import { useEffect, useRef, useState } from 'react'
import { Check, Rotate3d, RotateCcw, Maximize, Minimize, Pause, Play } from 'lucide-react'
import type { initGL } from './scene'

const colors = ['#366eff', '#ff6028', '#00b59f']
const names = [
  ['Cobalt', 'Sunset', 'Jade'],
  ['நீலம்', 'ஆரஞ்சு', 'பச்சை'],
]
const HOME = 0.8,
  TAU = 2 * Math.PI
export function Stage({ ta, expanded, toggle }: { ta: boolean; expanded: boolean; toggle: () => void }) {
  const node = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null)
  const shadow = useRef<HTMLDivElement>(null),
    sprite = useRef<HTMLDivElement>(null),
    cover = useRef<HTMLImageElement>(null)
  const state = useRef({ turn: HOME, aim: HOME, paint: 0, spin: false, pointer: -1, x: 0 })
  const redraw = useRef(() => {})
  const [paint, setPaint] = useState(0),
    [spin, setSpin] = useState(false)
  const [webgl, setWebgl] = useState(false),
    [engaged, setEngaged] = useState(false)
  const [sheet, setSheet] = useState(-1),
    [touched, setTouched] = useState(false)
  const p = state.current
  useEffect(() => {
    const area = node.current!,
      target = canvas.current!
    let closed = false,
      raf = 0,
      prev = 0
    let gl: ReturnType<typeof initGL> | undefined
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    function request() {
      if (!raf && !closed) raf = requestAnimationFrame(tick)
    }
    function lost(e?: Event) {
      e?.preventDefault()
      gl?.dispose()
      gl = undefined
      setWebgl(false)
      request()
    }
    function tick(time: number) {
      raf = 0
      if (closed || document.hidden) return
      const dt = Math.min(50, time - prev)
      prev = time
      if (p.spin) p.aim += dt * 0.00054
      p.turn += (p.aim - p.turn) * (reduce || p.pointer >= 0 ? 1 : 1 - Math.exp(-dt / 74))
      if (Math.abs(p.turn - p.aim) < 0.0008) p.turn = p.aim
      const a = p.turn
      if (gl)
        try {
          gl.show(a, p.paint, area.clientWidth)
        } catch {
          lost()
        }
      const degrees = Math.round((((((a - HOME) % TAU) + TAU) % TAU) * 360) / TAU)
      area.setAttribute('aria-valuenow', String(degrees))
      const s = shadow.current
      if (s) {
        const z = Math.abs(Math.cos(a)),
          x = Math.abs(Math.sin(a))
        s.style.width = 17 + 67 * z + '%'
        s.style.transform = 'translate(-50%,-50%) rotate(' + 9 * Math.sin(2 * a) + 'deg)'
        s.style.height = 12 + x * 13 + '%'
        s.style.top = 79 + x * 3 + '%'
      }
      if (!gl && sprite.current && cover.current) {
        const k = Math.round(degrees / 10) % 36
        const ready = Number(sprite.current.dataset.ready) === p.paint
        sprite.current.style.backgroundPosition = (k % 6) * 20 + '% ' + Math.floor(k / 6) * 20 + '%'
        sprite.current.style.opacity = ready && k !== 0 ? '1' : '0'
        cover.current.style.opacity = ready && k !== 0 ? '0' : '1'
      }
      if (p.spin || p.aim !== p.turn) request()
    }
    redraw.current = request
    const stage = area.parentElement!
    const sizeStage = () => {
      stage.style.setProperty('--unit', stage.clientHeight / 100 + 'px')
      request()
    }
    const ro = new ResizeObserver(sizeStage)
    ro.observe(stage)
    sizeStage()
    document.addEventListener('visibilitychange', request)
    target.addEventListener('webglcontextlost', lost)
    async function init() {
      try {
        const context = target.getContext('webgl2', {
          alpha: true,
          antialias: true,
          powerPreference: 'low-power',
        })
        if (!context) return
        const { initGL } = await import('./scene')
        if (closed || context.isContextLost()) return
        gl = initGL(target, context)
        gl.show(p.turn, p.paint, area.clientWidth)
        setWebgl(true)
        request()
      } catch {
        lost()
      }
    }
    init()
    request()
    return () => {
      closed = true
      ro.disconnect()
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', request)
      target.removeEventListener('webglcontextlost', lost)
      gl?.dispose()
    }
  }, [p])
  useEffect(() => {
    if (webgl || !engaged) return
    let live = true
    const image = new Image()
    image.onload = () => {
      if (live) setSheet(paint)
    }
    image.src = '/bus/spin-' + paint + '.webp'
    return () => {
      live = false
    }
  }, [webgl, engaged, paint])
  useEffect(() => {
    redraw.current()
  }, [sheet, paint, expanded, webgl])

  function auto(x: boolean) {
    p.spin = x
    setSpin(x)
    setEngaged(true)
    if (x) setTouched(true)
    redraw.current()
  }
  function reset() {
    auto(false)
    p.aim = HOME + Math.round((p.turn - HOME) / TAU) * TAU
    setTouched(false)
  }
  function turn(x: number) {
    auto(false)
    setTouched(true)
    p.aim += x
    redraw.current()
  }
  const drag = ta ? 'சுழற்ற இழுக்கவும்' : 'Drag to rotate'
  const spinText = spin ? (ta ? 'நிறுத்து' : 'Pause rotation') : ta ? 'தானாகச் சுழற்று' : 'Auto-rotate'
  const viewText = expanded ? (ta ? 'மூடு' : 'Exit 3D view') : ta ? '3D காட்சி' : 'Expand 3D view'
  return (
    <section className="stage" aria-label={ta ? 'கோவை நகரப் பேருந்து' : 'Coimbatore city bus'}>
      <div className="city-type" aria-hidden="true" data-label="KOVAI">
        KOVAI
      </div>
      <div
        className="vehicle"
        ref={node}
        tabIndex={0}
        role="slider"
        aria-label={drag}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={0}
        onKeyDown={(e) => {
          if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home'].includes(e.key)) {
            e.preventDefault()
            if (e.key === 'Home') reset()
            else turn(['ArrowLeft', 'ArrowDown'].includes(e.key) ? -0.35 : 0.35)
          }
        }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          auto(false)
          p.pointer = e.pointerId
          p.x = e.clientX
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (e.pointerId !== p.pointer) return
          const dx = e.clientX - p.x
          if (Math.abs(dx) < 1) return
          p.x = e.clientX
          turn((-dx / Math.max(260, e.currentTarget.clientWidth)) * 5.6)
        }}
        onLostPointerCapture={() => {
          p.pointer = -1
        }}
      >
        <div className="ground-shadow" ref={shadow} />
        <img
          className="bus-layer"
          ref={cover}
          src={'/bus/cover-' + paint + '.webp'}
          alt=""
          hidden={webgl}
          draggable={false}
        />
        <div
          className="bus-layer"
          ref={sprite}
          hidden={webgl}
          data-ready={sheet}
          style={{
            opacity: 0,
            backgroundImage: sheet === paint ? 'url(/bus/spin-' + paint + '.webp)' : 'none',
            backgroundSize: '600% 600%',
          }}
        />
        <canvas
          className="bus-layer"
          ref={canvas}
          style={{ opacity: webgl ? 1 : 0 }}
          aria-hidden="true"
        />
      </div>
      <div className="stage-controls">
        <div
          className="swatches flex items-center"
          role="group"
          aria-label={ta ? 'பேருந்து நிறம்' : 'Bus colour'}
        >
          {colors.map((c, i) => (
            <button
              key={c}
              className="swatch"
              aria-label={names[+ta][i]}
              title={names[+ta][i]}
              aria-pressed={paint === i}
              onClick={() => {
                p.paint = i
                setPaint(i)
                redraw.current()
              }}
            >
              <span style={{ background: c }}>{paint === i && <Check size={13} strokeWidth={3} />}</span>
            </button>
          ))}
        </div>
        {touched || spin ? (
          <button className="rotate-hint" onClick={reset}>
            <RotateCcw />
            {ta ? 'மீட்டமை' : 'Reset view'}
          </button>
        ) : (
          <span className="rotate-hint">
            <Rotate3d />
            {drag}
          </span>
        )}
        <div className="tools flex items-center justify-end">
          <button className="round" aria-label={spinText} title={spinText} onClick={() => auto(!spin)}>
            {spin ? <Pause /> : <Play />}
          </button>
          <button className="round" aria-label={viewText} title={viewText} onClick={toggle}>
            {expanded ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
    </section>
  )
}
