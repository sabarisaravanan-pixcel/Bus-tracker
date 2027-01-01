import { sheets, type Side, type End } from './surfaces.ts'

// Indexed sections of the body share a chassis. Both renderers use the
// same triangles and perspective, including on devices without WebGL.
type V3 = [number, number, number]
type Point = [number, number, number, number, number, number]
const PI = Math.PI
const H = 3.22,
  floor = 0.41,
  halfLength = 5.31,
  rear = -2.72,
  front = 3.04
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const series = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n)
const section = (y: number) => (y - floor) / (H - floor)
const topRake = (y: number) => Math.max(0, (y - 1.55) / (H - 1.55))
const halfWidth = (y: number) => 1.25 - 0.08 * topRake(y) - 0.034 * Math.max(0, (y - 3.1) / 0.12)
const reach = (end: number, y: number) =>
  end * (halfLength - (end > 0 ? 0.325 : 0.09) * topRake(y) - 0.04 * Math.max(0, (y - 3.1) / 0.12))
const heights = [
  floor,
  0.5,
  0.67,
  0.77,
  1.1,
  1.25,
  1.34,
  1.42,
  1.55,
  1.7,
  1.9,
  2.16,
  2.48,
  2.74,
  2.98,
  3.1,
  3.16,
  3.2,
  H,
]

// A negative fourth component indicates a solid material. Otherwise
// the final three attributes are u, v and an ambient lighting coefficient.
function colour(pos: V3, hex: number, light = 1): Point {
  return [
    ...pos,
    (-(((hex >> 16) & 255) + 0.001) * light) / 255,
    (((hex >> 8) & 255) * light) / 255,
    ((hex & 255) * light) / 255,
  ]
}
function endUV(rows: End, across: number, height: number) {
  const v = mix(rows.at(-1)![0], rows[0][0], section(height))
  let j = 1
  while (j < rows.length - 1 && rows[j][0] < v) j++
  const [ay, l, r] = rows[j - 1],
    [by, ll, rr] = rows[j]
  const t = (v - ay) / (by - ay)
  return [mix(mix(l, ll, t), mix(r, rr, t), across), v]
}
function sideUV(side: Side, z: number, y: number) {
  const sign = Math.sign(side.nose - side.rear)
  let u: number
  if (z < rear)
    u = mix(
      side.rear + sign * side.tail * topRake(y),
      side.backAxle,
      (z + halfLength) / (rear + halfLength),
    )
  else if (z < front) u = mix(side.backAxle, side.frontAxle, (z - rear) / (front - rear))
  else
    u = mix(
      side.frontAxle,
      side.nose - sign * side.rake * topRake(y),
      (z - front) / (halfLength - front),
    )
  const clearance = Math.max(0, 1 - (z + halfLength) / 0.91)
  return [
    u,
    mix(side.sill, side.roof, section(y)) -
      0.03 * (side.sill - side.roof) * clearance * (1 - section(y)) ** 5,
  ]
}

export function buildBus(index: number) {
  const sheet = sheets[index]
  const verts: number[] = []
  const uv = (p: V3, u: number, v: number, shade = 1): Point => [
    ...p,
    u / sheet.width,
    v / sheet.height,
    shade,
  ]
  const quad = (a: Point, b: Point, c: Point, d: Point) => {
    verts.push(...a, ...b, ...c, ...a, ...c, ...d)
  }
  function strip<A, B>(xs: A[], ys: B[], point: (x: A, y: B) => Point) {
    let last = ys.map((y) => point(xs[0], y))
    for (const x of xs.slice(1)) {
      const next = ys.map((y) => point(x, y))
      for (let i = 1; i < ys.length; i++) quad(last[i - 1], next[i - 1], next[i], last[i])
      last = next
    }
  }
  function block(x: number, y: number, z: number, w: number, h: number, d: number, hex: number) {
    const p = (i: number, j: number, k: number, b: number) =>
      colour([x + (i * w) / 2, y + (j * h) / 2, z + (k * d) / 2], hex, b)
    for (const i of [-1, 1]) {
      quad(p(i, -1, -1, 0.65), p(i, -1, 1, 0.65), p(i, 1, 1, 1.1), p(i, 1, -1, 1.1))
      quad(p(-1, -1, i, 0.86), p(1, -1, i, 0.86), p(1, 1, i, 1.2), p(-1, 1, i, 1.2))
      const f = i === 1 ? 1.5 : 0.5
      quad(p(-1, i, -1, f), p(1, i, -1, f), p(1, i, 1, f), p(-1, i, 1, f))
    }
  }
  // Cross sections around the curved front and rear corners.
  const faceCols = [
    -1, -0.994, -0.974, -0.935, -0.85, -0.64, -0.44, -0.25, 0, 0.25, 0.44, 0.64, 0.85, 0.935, 0.974,
    0.994, 1,
  ]
  for (const end of [-1, 1]) {
    const shape = end === 1 ? sheet.front : sheet.rear
    strip(faceCols, heights, (k, y) => {
      const side = Math.abs(k)
      const round = 0.125 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, side - 0.9) / 0.1, 2)))
      const lip = (y < 0.74 ? 0.04 : 0) * (1 - side ** 6)
      const lift = end < 0 ? 0.18 * (1 - section(y)) ** 5 : 0
      const z = reach(end, y) + end * (round + 0.049 * (1 - k * k) + lip)
      const [u, v] = endUV(shape, (1 + end * k) * 0.5, y)
      return uv([k * halfWidth(y), y + lift, z], u, v, 1 - 0.2 * side ** 14)
    })
  }
  // Each side has actual cut-outs around both axles.
  const columns = [-halfLength, -5.1, -4.4, -3.9, 0, 1.28, 2, 4.1, 4.7, 5.02, halfLength]
  for (const axle of [rear, front])
    for (const n of series(18)) columns.push(axle - 0.64 * Math.cos(n * PI))
  columns.sort((a, b) => a - b)
  for (const s of [-1, 1]) {
    const side = s === -1 ? sheet.driver : sheet.passenger
    strip(columns, heights, (z, y) => {
      const dx = Math.min(Math.abs(z - rear), Math.abs(z - front))
      const arch = dx < 0.63999 ? 0.527 + 0.627 * Math.sqrt(1 - (dx / 0.64) ** 2) : floor
      const edge = floor + 0.18 * Math.max(0, 1 - (z + halfLength) / 0.91)
      const level = Math.max(arch, y + (edge - floor) * (1 - section(y)) ** 5)
      const [u, v] = sideUV(side, z, level)
      const depth =
        z < rear
          ? mix(reach(-1, level), rear, (z + halfLength) / (rear + halfLength))
          : z > front
            ? mix(front, reach(1, level), (z - front) / (halfLength - front))
            : z
      return uv([s * halfWidth(level), level, depth], u, v, 0.95 + 0.05 * section(level))
    })
    // Dark wheel wells and mudguards sit behind the tyre sidewalls.
    for (const axle of [rear, front]) {
      block(s * 0.912, 0.8, axle, 0.34, 0.83, 1.38, 0x0f1217)
      strip(series(24), [1.075, 1.245], (t, x) =>
        colour([s * x, 0.527 + 0.628 * Math.sin(t * PI), axle + 0.641 * Math.cos(t * PI)], 0x101114),
      )
      block(s * 1.033, 0.355, axle - 0.635, 0.385, 0.44, 0.029, 0x1a191c)
      const wheel = sheet.driver
      const u0 = axle === front ? wheel.frontAxle : wheel.backAxle
      const wheelY = 0.517
      // Tyre tread, sidewall, lip, recessed dish and projecting hub.
      const segments = series(40)
      const tyreRows: [[number, number], ...[number, number][]] = [
        [0.75, 0.45],
        [0.765, 0.49],
        [0.79, 0.517],
        [0.909, 0.517],
        [0.918, 0.505],
        [0.929, 0.517],
        [1.03, 0.517],
        [1.039, 0.505],
        [1.05, 0.517],
        [1.15, 0.517],
        [1.174, 0.507],
        [1.19, 0.472],
      ]
      const rimRows = [
        [1.19, 0.472],
        [1.2, 0.41],
        [1.2, 0.305],
        [1.212, 0.279],
        [1.178, 0.244],
        [1.172, 0.193],
        [1.213, 0.124],
        [1.229, 0.077],
        [1.229, 0],
      ]
      const position = (t: number, x: number, r: number): V3 => [
        x * s,
        wheelY + Math.sin(t * 2 * PI) * r,
        axle + Math.cos(t * 2 * PI) * r,
      ]
      strip(segments, tyreRows, (t, [x, r]) =>
        colour(
          position(t, x, r),
          0x222226,
          (0.8 + 0.29 * Math.sin(2 * PI * t)) * (r === 0.505 ? 0.5 : 1),
        ),
      )
      strip(segments, rimRows, (t, [x, r]) => {
        const p = position(t, x, r),
          scale = wheel.wheel / 0.499
        return uv(
          p,
          u0 + (p[2] - axle) * scale,
          wheel.axleY - (p[1] - wheelY) * scale,
          1 + 0.12 * Math.sin(t * 2 * PI),
        )
      })
      strip(segments, [0.45, 0], (t, r) => colour(position(t, 0.75, r), 0x16171b))
    }
    // Raised steel mirror arms and rounded, black mirror shells.
    const height = sheet.classic ? 2.39 : 2.52
    const outer = sheet.classic ? 1.34 : 1.47
    block(s * 1.181, height, 5.17, 0.034, 0.034, 0.308, 0x262b32)
    block((s * (1.17 + outer)) / 2, height, 5.31, outer - 1.17, 0.025, 0.04, 0x2c3037)
    block(s * outer, height - 0.059, 5.31, 0.026, 0.123, 0.03, 0x272b2e)
    const mirrorH = sheet.classic ? 0.286 : 0.366
    const shell = [
      [0, 0.02],
      [0.04, 0.066],
      [0.13, 0.081],
      [0.82, 0.081],
      [0.96, 0.07],
      [1, 0.025],
    ]
    strip(series(16), shell, (t, [h, r]) => {
      const a = 2 * PI * t
      return colour(
        [s * outer + r * Math.cos(a), height - 0.1 - h * mirrorH, 5.31 + 0.56 * r * Math.sin(a)],
        Math.sin(a) < -0.6 ? 0x626875 : 0x242830,
        1.12 - 0.44 * h + 0.24 * Math.cos(a),
      )
    })
  }
  block(0, 0.59, 0, 2.1, 0.34, 9.46, 0x15151a)
  for (const axle of [rear, front]) block(0, 0.49, axle, 1.93, 0.17, 0.18, 0x1a1b1e)
  block(0, H - 0.03, -0.12, 2 * halfWidth(H) - 0.03, 0.038, 10.06, sheet.roof)
  return new Float32Array(verts)
}
