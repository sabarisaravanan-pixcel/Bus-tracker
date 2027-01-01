// Coordinates are in metres. +z points to the front, +y is up.
// Starting poses are fitted separately to each original photograph.
export const cameras = [
  { yaw: 25.7, distance: 11, eye: 1.31 },
  { yaw: 12.6, distance: 18.6, eye: 1.63 },
  { yaw: -18.5, distance: 12.3, eye: 1.39 },
]
export const spinRate = 24 // degrees per second
export const wrap = (angle: number) => ((angle % 360) + 360) % 360
export const dragDegrees = (dx: number, width: number) => (dx * 300) / Math.max(240, width)
export const stepAngle = (angle: number, ms: number) =>
  wrap(angle + (spinRate * Math.min(Math.max(ms, 0), 80)) / 1000)

export type Frame = {
  sin: number
  cos: number
  distance: number
  eye: number
  scale: number
  x: number
  y: number
  left: number
  right: number
  bottom: number
}

// Project the outer bounds before framing. A long bus must fit even when
// turned broadside on a phone, without stretching either axis.
export function frameFor(index: number, degrees: number, width: number, height: number): Frame {
  const { yaw, distance: homeDistance, eye: homeEye } = cameras[index]
  const a = ((yaw + wrap(degrees)) * Math.PI) / 180
  const sin = Math.sin(a),
    cos = Math.cos(a)
  const distance = homeDistance + 3 * (1 - cos),
    eye = homeEye - 0.2 * (1 - cos)
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity
  function include(x: number, y: number, z: number) {
    const depth = distance + x * sin - z * cos
    const u = (x * cos + z * sin) / depth
    const v = (eye - y) / depth
    minX = Math.min(minX, u)
    maxX = Math.max(maxX, u)
    minY = Math.min(minY, v)
    maxY = Math.max(maxY, v)
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      include(side * 1.24, 3.21, end * 5.22)
      include(side * 1.24, 0.38, end * 5.38)
      include(side * 1.23, 0, end * 3.16)
    }
    include(side * 1.54, 2.2, 5.51)
  }
  const scale = Math.min((width * 0.965) / (maxX - minX), (height * 0.96) / (maxY - minY))
  const x = (width - (maxX + minX) * scale) / 2
  const y = (height - (maxY + minY) * scale) / 2
  return {
    sin,
    cos,
    distance,
    eye,
    scale,
    x,
    y,
    left: x + scale * minX,
    right: x + scale * maxX,
    bottom: y + scale * maxY,
  }
}
