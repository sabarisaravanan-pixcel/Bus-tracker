// Model in metres. Forward is +X, pavement is y=0. Merge by material for mobile.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Surface = {
  tone: string
  gloss: number
  glow: number
  map?: HTMLCanvasElement
  alpha: boolean
}
export function makeBus() {
  const groups = new Map<Surface, T.BufferGeometry[]>()
  function mat(tone: string, gloss = 0.12, glow = 0, map?: HTMLCanvasElement, alpha = false) {
    return { tone, gloss, glow, map, alpha }
  }
  const paint = mat('primary', 0.39, 0.32),
    trim = mat('trim', 0.24, 0.38),
    black = mat('#090e19', 0.22)
  const rubber = mat('#0c0e16', 0.012),
    tread = mat('#171923', 0.035),
    silver = mat('#afbcca', 0.58)
  const chrome = mat('#dae7ff', 0.73),
    graphite = mat('#242d3e', 0.2),
    steel = mat('#5d6a82', 0.48)
  const red = mat('#ff1734', 0.12, 1),
    led = mat('#bbf7ff', 0.09, 1.35),
    gold = mat('#ffb22c', 0.1, 1.1)
  const glass = mat('#122345', 0.68)
  function put(
    g: T.BufferGeometry,
    m: Surface,
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (g.index) {
      const indexed = g
      g = g.toNonIndexed()
      indexed.dispose()
    }
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'ZYX')))
    g.translate(x, y, z)
    if (!groups.has(m)) groups.set(m, [])
    groups.get(m)!.push(g)
  }
  function box(
    m: Surface,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
    rz = 0,
    rx = 0,
  ) {
    put(
      r ? new RoundedBoxGeometry(w, h, d, r > 0.1 ? 3 : 1, r) : new T.BoxGeometry(w, h, d),
      m,
      x,
      y,
      z,
      rx,
      0,
      rz,
    )
  }
  function cyl(m: Surface, x: number, y: number, z: number, r: number, d: number, n = 36) {
    put(new T.CylinderGeometry(r, r, d, n), m, x, y, z, Math.PI / 2)
  }
  function tor(m: Surface, x: number, y: number, z: number, r: number, t: number) {
    put(new T.TorusGeometry(r, t, 8, 48), m, x, y, z)
  }
  function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    const a = document.createElement('canvas')
    a.width = w
    a.height = h
    draw(a.getContext('2d')!)
    return a
  }
  function plane(m: Surface, x: number, y: number, z: number, w: number, h: number, ry = 0, rz = 0) {
    put(new T.PlaneGeometry(w, h), m, x, y, z, 0, ry, rz)
  }
  function line(m: Surface, a: number[], b: number[], r: number) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      v = end.clone().sub(start)
    const center = start.clone().add(end).multiplyScalar(0.5)
    const geo = new T.CylinderGeometry(r, r, v.length(), 8)
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()))
    put(geo, m, center.x, center.y, center.z)
  }
  // A straight-sided town bus. Model the tyre cut-outs in the shell so that
  // the wheel wells are visible from below as the camera passes the axles.
  const axles = [-3.49, 3.62]
  const body = new T.Shape()
  body.moveTo(-5.93, 1.7)
  body.lineTo(-5.93, 0.26)
  for (const x of axles) {
    body.lineTo(x - 0.69, 0.26)
    body.lineTo(x - 0.69, 0.57)
    body.absarc(x, 0.57, 0.69, Math.PI, 0, true)
    body.lineTo(x + 0.69, 0.26)
  }
  body.lineTo(5.93, 0.26)
  body.lineTo(5.93, 1.7)
  body.closePath()
  put(
    new T.ExtrudeGeometry(body, {
      depth: 2.39,
      bevelEnabled: true,
      bevelThickness: 0.075,
      bevelSize: 0.065,
      bevelSegments: 4,
      curveSegments: 20,
    }),
    paint,
    0,
    0,
    -1.195,
  )
  box(rubber, 0, 0.5, 0, 11.65, 0.35, 1.99, 0.1)
  box(black, 0, 2.41, 0, 11.78, 1.54, 2.54, 0.09)
  box(paint, -0.008, 3.22, 0, 11.95, 0.224, 2.55, 0.11)
  box(paint, -0.012, 3.31, 0, 11.77, 0.115, 2.31, 0.05)
  for (const x of [-3.15, 2.6]) box(silver, x, 3.38, 0, 0.77, 0.052, 0.86, 0.023)

  const ivory = mat('#fffbec', 0.12, 0.81),
    graphiteLight = mat('#3c4653', 0.21, 0.45)
  const tamilFont = '"Noto Sans Tamil Variable", "Noto Sans Tamil", sans-serif'
  const latinFont = '"Liberation Sans", Arial, sans-serif'
  function label(
    text: string,
    w: number,
    h: number,
    color: string,
    bg: string,
    size: number,
    tamil = false,
  ) {
    return mat(
      '#ffffff',
      0.01,
      0.97,
      tex(w, h, (c) => {
        c.fillStyle = bg
        c.fillRect(0, 0, w, h)
        c.font = 'bold ' + size + 'px ' + (tamil ? tamilFont : latinFont)
        c.fillStyle = color
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(text, w / 2, h * 0.55, w * 0.95)
      }),
    )
  }
  const sign = label('TN  38  KG  095', 720, 145, '#151725', '#ffc824', 101)
  const destination = label('95   காந்திபுரம்', 1536, 204, '#ffcd45', '#0e1421', 143, true)
  const city = label('கோவை மாநகர்', 1280, 142, '#ffffff', '#141720', 94, true)
  const maker = label('A S H O K   L E Y L A N D', 1200, 120, '#eff4ff', '#222634', 89)
  const plaque = label('சிங்காநல்லூர்', 660, 154, '#9d1428', '#faffff', 86, true)
  const board = mat(
    '#ffffff',
    0.02,
    1,
    tex(300, 300, (c) => {
      c.fillStyle = '#fff7e1'
      c.beginPath()
      c.arc(150, 150, 149, 0, 2 * Math.PI)
      c.fill()
      c.font = 'bold 199px ' + latinFont
      c.fillStyle = '#c8102f'
      c.textAlign = 'center'
      c.fillText('95', 150, 217)
    }),
    true,
  )
  const name = mat(
    'lettering',
    0.01,
    0.94,
    tex(1216, 326, (c) => {
      c.font = 'bold 81px ' + tamilFont
      c.textAlign = 'center'
      c.fillStyle = '#ffffff'
      c.fillText('தமிழ்நாடு', 608, 80)
      c.fillText('அரசுப் போக்குவரத்துக் கழகம்', 608, 188, 1176)
      c.fillText('கோவை', 608, 298)
    }),
    true,
  )
  // Swept twin stripes curve up across the rear axle. Mask the wheel
  // arches in local coordinates before mirroring the passenger side.
  function bands(reverse: boolean) {
    return mat(
      'trim',
      0.13,
      0.35,
      tex(3072, 420, (c) => {
        if (reverse) {
          c.translate(3072, 0)
          c.scale(-1, 1)
        }
        c.fillStyle = 'white'
        c.beginPath()
        c.moveTo(0, 155)
        c.bezierCurveTo(423, 206, 561, -34, 952, 138)
        c.bezierCurveTo(1610, 415, 2430, 259, 3072, 250)
        c.lineTo(3072, 420)
        c.lineTo(0, 420)
        c.fill()
        c.globalCompositeOperation = 'destination-out'
        c.beginPath()
        c.moveTo(0, 202)
        c.bezierCurveTo(420, 237, 540, 5, 960, 179)
        c.bezierCurveTo(1630, 457, 2230, 289, 3072, 254)
        c.bezierCurveTo(2230, 295, 1580, 498, 960, 207)
        c.bezierCurveTo(540, 31, 430, 268, 0, 244)
        c.fill()
        for (const x of axles) {
          const cx = (x / 11.92 + 0.5) * 3072
          c.beginPath()
          c.arc(cx, 321, 162, Math.PI, 2 * Math.PI)
          c.lineTo(cx + 162, 420)
          c.lineTo(cx - 162, 420)
          c.fill()
        }
      }),
      true,
    )
  }
  const view = mat(
    '#ffffff',
    0.49,
    0.13,
    tex(512, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512)
      g.addColorStop(0, '#1b202a')
      g.addColorStop(0.2, '#495966')
      g.addColorStop(0.39, '#98a1b3')
      g.addColorStop(0.64, '#64748a')
      g.addColorStop(1, '#283344')
      c.fillStyle = g
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = '#101727'
      c.fillRect(0, 69, 512, 32)
      c.fillRect(0, 430, 512, 82)
      c.fillRect(37, 78, 24, 410)
      c.fillRect(286, 78, 18, 410)
      c.fillStyle = '#ffc83f'
      c.fillRect(0, 108, 512, 7)
      c.fillRect(147, 98, 8, 395)
      for (let i = 0; i < 2; i++) {
        const x = 253 * i + 18
        c.fillStyle = '#172e52'
        c.beginPath()
        c.roundRect(x, 309, 196, 212, 26)
        c.fill()
        c.fillStyle = '#5585bc'
        c.beginPath()
        c.roundRect(x + 6, 314, 184, 48, 17)
        c.fill()
        c.fillStyle = '#1c354e'
        c.fillRect(x + 38, 327, 127, 15)
        c.strokeStyle = '#171a1f'
        c.lineWidth = 6
        c.beginPath()
        c.moveTo(x + 90, 110)
        c.lineTo(x + 90, 168)
        c.stroke()
        c.beginPath()
        c.roundRect(x + 64, 165, 52, 42, 17)
        c.stroke()
      }
      c.fillStyle = '#eff9ff33'
      c.beginPath()
      c.moveTo(230, 0)
      c.lineTo(438, 0)
      c.lineTo(223, 405)
      c.lineTo(141, 405)
      c.fill()
    }),
  )
  const windscreen = mat(
    '#ffffff',
    0.49,
    0.29,
    tex(960, 560, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 560)
      g.addColorStop(0, '#222532')
      g.addColorStop(0.35, '#283443')
      g.addColorStop(1, '#697784')
      c.fillStyle = g
      c.fillRect(0, 0, 960, 560)
      for (const x of [0, 721]) {
        c.fillStyle = '#7f8b9b'
        c.fillRect(x, 54, 239, 398)
        c.fillStyle = '#23252f'
        for (let i = 0; i < 3; i++) c.fillRect(x + 82 * i, 54, 15, 400)
        for (let i = 0; i < 4; i++) c.fillRect(x, 116 + 80 * i, 239, 9)
      }
      c.fillStyle = '#191e2b'
      c.fillRect(0, 58, 960, 21)
      c.fillRect(0, 465, 960, 95)
      c.strokeStyle = '#ffbc4c'
      c.lineWidth = 8
      c.beginPath()
      c.moveTo(280, 0)
      c.lineTo(280, 412)
      c.moveTo(698, 0)
      c.lineTo(698, 388)
      c.stroke()
      c.strokeStyle = '#141725'
      c.lineWidth = 21
      c.beginPath()
      c.ellipse(244, 486, 133, 60, 0.04, 0, 2 * Math.PI)
      c.stroke()
      c.fillStyle = '#e3fbff1a'
      c.beginPath()
      c.moveTo(0, 5)
      c.lineTo(597, 0)
      c.lineTo(164, 459)
      c.lineTo(0, 391)
      c.fill()
    }),
  )
  const flare = mat(
    '#fff9ec',
    0,
    1,
    tex(160, 160, (c) => {
      const g = c.createRadialGradient(80, 80, 0, 80, 80, 80)
      g.addColorStop(0, '#ffffffff')
      g.addColorStop(0.23, '#def5ff99')
      g.addColorStop(0.48, '#a8dbff30')
      g.addColorStop(1, '#7ad4ff00')
      c.fillStyle = g
      c.fillRect(0, 0, 160, 160)
    }),
    true,
  )
  const front = Math.PI / 2
  function disc(m: Surface, x: number, y: number, z: number, r: number, d: number) {
    put(new T.CylinderGeometry(r, r, d, 32), m, x, y, z, 0, 0, front)
  }
  for (const s of [1, -1]) {
    const turn = s < 0 ? Math.PI : 0
    plane(bands(s < 0), 0, 0.942, 1.272 * s, 11.92, 1.49, turn)
    box(black, -0.035, 1.71, s * 1.27, 11.72, 0.118, 0.024)
    box(paint, -0.02, 1.662, s * 1.294, 11.82, 0.044, 0.014)
    box(black, -0.03, 3.091, s * 1.266, 11.75, 0.112, 0.035)
    box(silver, -0.03, 3.133, s * 1.28, 11.68, 0.012, 0.036)
    // Split windows with sliding panes, safety bars and blue seats.
    for (let i = 0; i < 8; i++) {
      const x = -5.133 + i * 1.238
      plane(view, x, 2.403, s * 1.282, 1.165, 1.24, turn)
      box(black, x + 0.603, 2.42, 1.284 * s, 0.064, 1.37, 0.022)
      box(steel, x + 0.572, 2.4, 1.295 * s, 0.012, 1.28, 0.018)
      box(graphite, x, 2.397, 1.299 * s, 0.026, 1.264, 0.02)
      for (const y of [1.84, 1.99, 2.14, 2.72]) {
        box(black, x, y, 1.296 * s, 1.183, 0.024, 0.02)
        box(steel, x, y + 0.012, 1.31 * s, 1.183, 0.008, 0.007)
      }
    }
    // Driver's cabin.
    box(black, 4.987, 2.188, s * 1.277, 1.657, 1.858, 0.04)
    plane(view, 4.992, 2.39, s * 1.307, 1.527, 1.177, turn)
    box(black, 5.19, 2.397, 1.32 * s, 0.041, 1.24, 0.03)
    box(paint, 5.005, 1.721, 1.304 * s, 1.61, 0.051, 0.022)
    box(graphite, 4.92, 1.49, 1.308 * s, 0.21, 0.061, 0.046, 0.016)
    box(chrome, 4.92, 1.498, 1.342 * s, 0.15, 0.019, 0.023, 0.008)
    for (const x of [4.25, 5.26, 5.73]) box(rubber, x, 2.19, 1.31 * s, 0.014, 1.797, 0.016)
    plane(name, s === 1 ? 2.56 : -0.59, 1.433, s * 1.304, 2.59, 0.448, turn)
    box(rubber, 0.05, 1.144, 1.276 * s, 5.78, 0.02, 0.014)
    for (const x of [-2.53, -1.34, -0.1, 1.2, 2.53]) {
      box(graphite, x, 0.674, 1.278 * s, 0.009, 0.935, 0.008)
      box(silver, x + 0.112, 1.063, 1.285 * s, 0.085, 0.033, 0.017, 0.005)
    }
    for (const x of [-5.55, -4.46, -2.35, 0.1, 2.48, 4.562, 5.64]) {
      box(rubber, x, 0.493, 1.287 * s, 0.146, 0.06, 0.025, 0.011)
      box(gold, x, 0.496, 1.307 * s, 0.114, 0.031, 0.012, 0.006)
    }
    for (let i = 0; i < 12; i++) box(black, 5.34 + 0.032 * i, 0.695, 1.274 * s, 0.017, 0.18, 0.013)
    for (const x of [-5.59, 5.645]) {
      box(black, x, 3.239, 1.266 * s, 0.172, 0.068, 0.024, 0.011)
      box(ivory, x, 3.239, 1.287 * s, 0.129, 0.032, 0.014, 0.004)
    }
    if (s < 0)
      for (const x of [1.09, 5.023]) {
        box(rubber, x, 1.653, -1.34, 1.23, 2.842, 0.048, 0.023)
        for (const d of [-1, 1]) {
          const a = x + d * 0.294
          box(steel, a, 1.65, -1.378, 0.55, 2.734, 0.032, 0.011)
          box(glass, a, 1.645, -1.403, 0.504, 2.672, 0.021, 0.01)
          box(gold, x + d * 0.117, 1.581, -1.434, 0.023, 1.23, 0.025)
          box(trim, a, 0.613, -1.423, 0.52, 0.454, 0.012)
        }
        box(chrome, x, 0.244, -1.405, 1.155, 0.036, 0.022)
      }
    // Narrow twin arm mirrors.
    line(black, [5.86, 3.041, 1.213 * s], [5.929, 3.016, 1.615 * s], 0.027)
    line(black, [5.929, 3.016, 1.615 * s], [6.061, 2.87, 1.688 * s], 0.027)
    line(black, [6.061, 2.87, 1.688 * s], [6.061, 2.382, 1.688 * s], 0.024)
    box(black, 6.05, 2.408, 1.68 * s, 0.133, 0.494, 0.25, 0.057)
    box(graphiteLight, 6.121, 2.408, 1.68 * s, 0.038, 0.433, 0.218, 0.014)
    box(silver, 5.975, 2.408, 1.68 * s, 0.028, 0.443, 0.22, 0.012)
    for (const x of axles) {
      cyl(rubber, x, 0.59, 1.026 * s, 0.652, 0.325)
      cyl(tread, x, 0.59, 1.15 * s, 0.587, 0.269)
      tor(rubber, x, 0.59, 1.25 * s, 0.487, 0.098)
      tor(tread, x, 0.59, 1.328 * s, 0.506, 0.015)
      tor(tread, x, 0.59, 1.339 * s, 0.458, 0.009)
      cyl(chrome, x, 0.59, 1.315 * s, 0.379, 0.085)
      tor(steel, x, 0.59, 1.361 * s, 0.322, 0.035)
      cyl(steel, x, 0.59, 1.365 * s, 0.268, 0.04)
      cyl(silver, x, 0.59, 1.394 * s, 0.199, 0.066)
      tor(chrome, x, 0.59, 1.42 * s, 0.144, 0.021)
      cyl(graphite, x, 0.59, 1.431 * s, 0.11, 0.034)
      cyl(silver, x, 0.59, 1.455 * s, 0.076, 0.031)
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5
        cyl(rubber, x + Math.cos(a) * 0.265, 0.59 + Math.sin(a) * 0.265, 1.395 * s, 0.046, 0.024, 14)
        cyl(chrome, x + Math.cos(a) * 0.157, 0.59 + Math.sin(a) * 0.157, 1.433 * s, 0.019, 0.036, 6)
      }
    }
    for (const x of axles) {
      for (const a of [-1, 1]) box(rubber, x + a * 0.682, 0.409, 1.033 * s, 0.032, 0.492, 0.38)
    }
    // Rounded teardrop housings and paired circular headlights.
    const lamp = new T.Shape()
    lamp.moveTo(-s * 0.49, 0.63)
    lamp.bezierCurveTo(-s * 0.64, 0.94, -s * 0.82, 1.154, -s * 1.185, 1.134)
    lamp.bezierCurveTo(-s * 1.125, 0.786, -s * 1.021, 0.536, -s * 0.49, 0.63)
    put(
      new T.ExtrudeGeometry(lamp, {
        depth: 0.035,
        bevelSize: 0.018,
        bevelThickness: 0.014,
        bevelSegments: 3,
      }),
      black,
      6.019,
      0,
      0,
      0,
      front,
    )
    for (const [z, y, r] of [
      [0.711, 0.737, 0.083],
      [0.902, 0.857, 0.097],
      [1.056, 1.016, 0.058],
    ]) {
      disc(steel, 6.081, y, z * s, r + 0.023, 0.044)
      disc(black, 6.105, y, z * s, r + 0.011, 0.01)
      disc(z > 1 ? gold : led, 6.116, y, z * s, r, 0.02)
      if (z < 1) plane(flare, 6.142, y, z * s, 0.483, 0.476, front)
    }
    // Painted A-pillar and corner trim.
    box(paint, 5.893, 2.34, 1.21 * s, 0.219, 1.931, 0.146, 0.067, 0.083)
    box(black, -6.003, 1.072, 0.992 * s, 0.036, 0.891, 0.263, 0.017)
    for (const [y, tone] of [
      [1.35, red],
      [1.14, gold],
      [0.929, ivory],
      [0.753, red],
    ] as const) {
      put(new T.CylinderGeometry(0.088, 0.088, 0.041, 24), tone, -6.036, y, s * 0.992, 0, 0, front)
    }
  }
  // Raked two-part windscreen, black cowl and raised Tamil route display.
  const rake = 0.092
  box(paint, 5.894, 3.202, 0, 0.2, 0.182, 2.476, 0.087, rake)
  box(black, 5.979, 2.285, 0, 0.162, 1.799, 2.344, 0.076, rake)
  const nose = (y: number) => 6.072 - (y - 2.283) * Math.tan(rake)
  function windshieldDecal(m: Surface, y: number, z: number, w: number, h: number, d = 0.012) {
    plane(m, nose(y) + d, y, z, w, h, front, rake)
  }
  windshieldDecal(windscreen, 2.278, 0, 2.241, 1.061)
  windshieldDecal(destination, 2.962, 0, 2.153, 0.277)
  windshieldDecal(city, 1.63, 0, 2.209, 0.216)
  windshieldDecal(board, 2.472, -0.853, 0.405, 0.405, 0.032)
  windshieldDecal(plaque, 2.083, 0.693, 0.641, 0.141, 0.026)
  box(black, nose(2.278) + 0.018, 2.278, 0, 0.031, 1.154, 0.046, 0.01, rake)
  for (const s of [-1, 1]) {
    const z = s * 0.542
    line(black, [6.226, 1.756, z + 0.123], [6.175, 1.887, z - 0.136], 0.016)
    line(black, [6.222, 1.819, z - 0.436], [6.194, 1.996, z + 0.362], 0.02)
    line(steel, [6.242, 1.835, z - 0.436], [6.204, 2.012, z + 0.362], 0.007)
    box(black, 5.988, 3.208, s * 1.016, 0.047, 0.055, 0.178, 0.013)
    box(ivory, 6.018, 3.208, s * 1.016, 0.026, 0.033, 0.138, 0.006)
  }
  box(paint, 6.007, 1.049, 0, 0.084, 0.758, 2.43, 0.041)
  box(black, 6.089, 1.386, 0, 0.124, 0.202, 2.236, 0.047)
  for (const y of [1.338, 1.4, 1.459]) box(steel, 6.16, y, 0, 0.021, 0.015, 2.151)
  box(chrome, 6.102, 1.287, 0, 0.06, 0.048, 2.118, 0.013)
  plane(maker, 6.177, 1.407, 0, 1.42, 0.151, front)
  box(graphite, 6.058, 1.178, 0, 0.031, 0.121, 1.448, 0.01)
  for (const y of [1.136, 1.19]) box(black, 6.078, y, 0, 0.018, 0.032, 1.452)
  disc(chrome, 6.074, 0.944, 0, 0.102, 0.042)
  disc(graphite, 6.108, 0.944, 0, 0.078, 0.029)
  disc(silver, 6.129, 0.944, 0, 0.043, 0.019)
  for (const s of [1, -1]) {
    line(black, [6.089, 0.683, 0], [6.089, 0.816, s * 0.513], 0.052)
    line(steel, [6.089, 0.738, 0], [6.089, 0.866, s * 0.506], 0.012)
  }
  // Low red skirt and white reflector tape.
  box(trim, 5.917, 0.413, 0, 0.274, 0.473, 2.544, 0.084)
  box(trim, -5.917, 0.413, 0, 0.273, 0.473, 2.544, 0.084)
  for (const s of [-1, 1]) {
    box(ivory, 6.051 * s, 0.268, 0, 0.023, 0.048, 2.45, 0.011)
    for (const y of [0.367, 0.423, 0.479]) box(black, 6.056 * s, y, 0, 0.02, 0.034, 1.418)
    for (const z of [-0.95, 0.95]) {
      disc(steel, 6.061 * s, 0.46, z, 0.093, 0.018)
      disc(s > 0 ? ivory : red, 6.083 * s, 0.46, z, 0.066, 0.022)
    }
    box(black, 6.085 * s, 0.511, 0, 0.051, 0.192, 0.722, 0.025)
    plane(sign, 6.117 * s, 0.511, 0, 0.676, 0.143, front * s)
  }
  box(glass, -5.924, 2.364, 0, 0.096, 1.197, 2.321, 0.044)
  plane(destination, -5.987, 2.63, 0, 2.066, 0.265, -front)
  for (let j = 0; j < 6; j++) box(black, -6.002, 0.913 + j * 0.082, 0, 0.041, 0.052, 1.496, 0.016)
  box(red, -5.986, 3.218, 0, 0.043, 0.035, 0.779)
  return Array.from(groups, ([surface, geometries]) => {
    const geometry = mergeGeometries(geometries, false)
    geometries.forEach((g) => g.dispose())
    return { surface, geometry }
  })
}
