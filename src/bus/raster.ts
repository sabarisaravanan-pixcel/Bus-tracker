import type { Frame } from './orbit.ts'

// Fallback for browsers where hardware acceleration is disabled. Project
// the same mesh with a depth buffer and perspective-correct UV interpolation.
export function raster(
  mesh: Float32Array,
  f: Frame,
  tex: Uint8ClampedArray,
  tw: number,
  th: number,
  pixels: Uint8ClampedArray,
  depth: Float32Array,
  w: number,
  h: number,
) {
  pixels.fill(0)
  depth.fill(0)
  const { cos, sin, eye, distance, x, y, scale } = f
  const p = new Float64Array(18)
  for (let start = 0; start < mesh.length; start += 18) {
    for (let i = 0; i < 18; i += 6) {
      const j = start + i
      const a = mesh[j],
        b = mesh[j + 1],
        c = mesh[j + 2]
      const z = 1 / (distance + a * sin - c * cos)
      p[i] = x + (a * cos + c * sin) * scale * z
      p[i + 1] = y + (eye - b) * scale * z
      p[i + 2] = z
      p[i + 3] = mesh[j + 3] * z
      p[i + 4] = mesh[j + 4] * z
      p[i + 5] = mesh[j + 5] * z
    }
    const ax = p[0],
      ay = p[1],
      bx = p[6],
      by = p[7],
      cx = p[12],
      cy = p[13]
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (Math.abs(area) < 0.001) continue
    const minX = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)),
      maxX = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx) - 0.5))
    const minY = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)),
      maxY = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5))
    const db = (cy - ay) / area,
      dc = (ay - by) / area
    const flat = p[3] < 0
    for (let row = minY; row <= maxY; row++) {
      let b = (minX + 0.5 - ax) * db - ((row + 0.5 - ay) * (cx - ax)) / area
      let c = (minX + 0.5 - ax) * dc + ((row + 0.5 - ay) * (bx - ax)) / area
      let index = row * w + minX
      for (let col = minX; col <= maxX; col++, b += db, c += dc, index++) {
        const a = 1 - b - c
        if (b < -0.000001 || c < -0.000001 || a < -0.000001) continue
        const z = a * p[2] + b * p[8] + c * p[14]
        if (depth[index] >= z) continue
        depth[index] = z
        const inv = 1 / z
        const u = (a * p[3] + b * p[9] + c * p[15]) * inv,
          v = (a * p[4] + b * p[10] + c * p[16]) * inv
        const light = (a * p[5] + b * p[11] + c * p[17]) * inv
        const dst = index * 4
        if (flat) {
          pixels[dst] = -255 * u
          pixels[dst + 1] = 255 * v
          pixels[dst + 2] = 255 * light
        } else {
          const tx = u * tw - 0.5,
            ty = v * th - 0.5
          const ix = tx | 0,
            iy = ty | 0
          const fx = tx - ix,
            fy = ty - iy
          const base = (iy * tw + ix) * 4
          for (let k = 0; k < 3; k++) {
            const pos = base + k,
              lo = pos + tw * 4
            const t = tex[pos] + fx * (tex[pos + 4] - tex[pos])
            const d = tex[lo] + fx * (tex[lo + 4] - tex[lo])
            pixels[dst + k] = light * (t + (d - t) * fy)
          }
        }
        pixels[dst + 3] = 255
      }
    }
  }
}
