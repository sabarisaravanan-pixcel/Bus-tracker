import { dragDegrees, stepAngle, wrap } from './orbit.ts'
import { paints } from './paints.ts'
import { renderer } from './renderer.ts'

export function turntable(
  host: HTMLElement,
  index: number,
  changed: (degrees: number, playing: boolean) => void,
  failure: () => void,
) {
  const photo = new Image()
  let view: ReturnType<typeof renderer> | undefined
  let angle = 0,
    target = 0,
    playing = false,
    pending = 0,
    last = 0,
    closed = false
  let pointer: { x: number; start: number } | undefined
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  function request() {
    if (!pending && !closed && !document.hidden) pending = requestAnimationFrame(tick)
  }
  function tick(time: number) {
    pending = 0
    if (closed || document.hidden || !view) return
    const dt = last ? Math.min(80, time - last) : 16
    last = time
    if (playing) {
      angle = target = stepAngle(angle, dt)
    } else if (angle !== target) {
      const delta = target - angle
      if (pointer || reduce.matches || Math.abs(delta) < 0.05) angle = target
      else angle += delta * (1 - Math.exp(-dt / 85))
    }
    const moving = playing || angle !== target
    const degrees = Math.round(wrap(angle)) % 360
    const home = !moving && degrees === 0 && (!pointer || wrap(angle) === 0)
    // Keep the approved full-resolution cutout at rest. Once turning,
    // stay on the mesh all the way round, including across the zero angle.
    if (!home) view.draw(angle, moving || !!pointer)
    host.parentElement?.classList.toggle('turning', !home)
    changed(degrees, playing)
    if (moving) request()
    else last = 0
  }
  function visibility() {
    last = 0
    if (!document.hidden) request()
  }
  const resize = new ResizeObserver(request)
  resize.observe(host)
  document.addEventListener('visibilitychange', visibility)
  photo.onload = () => {
    if (closed) return
    view = renderer(host, photo, index, request)
    request()
  }
  photo.onerror = () => {
    if (!closed) failure()
  }
  photo.src = '/models/' + paints[index].id + '.webp?v=kovai6'
  return {
    toggle() {
      pointer = undefined
      target = angle
      playing = !playing
      changed(Math.round(wrap(angle)) % 360, playing)
      request()
    },
    step(delta: number) {
      playing = false
      pointer = undefined
      target += delta
      request()
    },
    home() {
      playing = false
      pointer = undefined
      target = 360 * Math.round(angle / 360)
      request()
    },
    start(x: number) {
      playing = false
      target = angle
      pointer = { x, start: angle }
      request()
    },
    move(x: number) {
      if (!pointer) return
      target = angle = pointer.start + dragDegrees(x - pointer.x, host.clientWidth)
      request()
    },
    release() {
      pointer = undefined
      if (!playing && Math.abs(angle - 360 * Math.round(angle / 360)) < 1)
        target = 360 * Math.round(angle / 360)
      request()
    },
    close() {
      closed = true
      resize.disconnect()
      document.removeEventListener('visibilitychange', visibility)
      cancelAnimationFrame(pending)
      photo.onload = photo.onerror = null
      view?.close()
      host.parentElement?.classList.remove('turning')
    },
  }
}
