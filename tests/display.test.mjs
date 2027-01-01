import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { languageNames, readLocale, translations } from '../src/i18n.ts'
import { paints } from '../src/bus/paints.ts'
import { buildBus } from '../src/bus/mesh.ts'
import { sheets } from '../src/bus/surfaces.ts'
import { frameFor, wrap, dragDegrees, stepAngle } from '../src/bus/orbit.ts'
import { raster } from '../src/bus/raster.ts'

test('every language covers the login, errors, help and all bus controls', () => {
  const expected = ['en', 'ta', 'hi', 'ml', 'kn', 'te', 'tcy', 'kok'].sort()
  assert.deepEqual(Object.keys(languageNames).sort(), expected)
  assert.deepEqual(Object.keys(translations).sort(), expected)
  for (const code of expected) {
    const t = translations[code]
    assert.equal(readLocale(code), code)
    assert.deepEqual(Object.keys(t).sort(), Object.keys(translations.en).sort())
    assert.deepEqual(Object.keys(t.errors).sort(), Object.keys(translations.en.errors).sort())
    assert.notEqual(t.passenger, t.conductor)
    assert.equal(t.colors.length, paints.length)
    const { errors, colors, ...rest } = t
    for (const entry of [...Object.values(rest), ...Object.values(errors), ...colors])
      assert.ok(entry.trim())
    if (code !== 'en') assert.notEqual(t.submit, translations.en.submit)
  }
})

test('missing and invalid saved languages select English', () => {
  for (const v of [null, '', 'other', 'constructor', '__proto__']) assert.equal(readLocale(v), 'en')
})

test('only the three reference buses are shipped at full resolution with transparency', () => {
  const names = ['yellow-red', 'blue-yellow', 'magenta-yellow']
  assert.deepEqual(
    paints.map((p) => p.id),
    names,
  )
  assert.deepEqual(
    readdirSync(new URL('../public/bus/', import.meta.url)).sort(),
    names.map((n) => n + '.webp').sort(),
  )
  for (const { id, width, height } of paints) {
    const bytes = readFileSync(new URL('../public/bus/' + id + '.webp', import.meta.url))
    assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8X')
    assert.ok((bytes[20] & 0x10) !== 0, id + ' must have alpha')
    assert.equal(bytes.readUIntLE(24, 3) + 1, width)
    assert.equal(bytes.readUIntLE(27, 3) + 1, height)
    assert.ok(width >= 1400 && height >= 1000)
  }
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.ok(html.includes('/bus/' + paints[0].id + '.webp'))
})

test('horizontal drag works in both directions and automatic motion wraps at 360°', () => {
  assert.equal(wrap(360), 0)
  assert.equal(wrap(-30), 330)
  assert.equal(dragDegrees(0, 360), 0)
  assert.equal(dragDegrees(120, 360), 100)
  assert.equal(dragDegrees(-120, 360), -100)
  assert.equal(dragDegrees(240, 720), 100)
  assert.ok(Math.abs(stepAngle(359, 50) - 0.2) < 1e-10)
  assert.equal(stepAngle(13, 0), 13)
  assert.equal(stepAngle(13, 4000), stepAngle(13, 80))
})

for (const [index, { id }] of paints.entries()) {
  const mesh = buildBus(index)
  test(id + ' model uses the correct texture sheet and valid coordinates', () => {
    const data = readFileSync(new URL('../public/models/' + id + '.webp', import.meta.url))
    const sheet = sheets[index]
    assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8 ')
    assert.equal(data.readUInt16LE(26) & 0x3fff, sheet.width)
    assert.equal(data.readUInt16LE(28) & 0x3fff, sheet.height)
    assert.ok(mesh.length > 0 && mesh.length % 18 === 0 && mesh.every(Number.isFinite))
    for (let j = 3; j < mesh.length; j += 6) {
      if (mesh[j] < 0) continue // untextured material
      assert.ok(mesh[j] <= 1 && mesh[j + 1] >= 0 && mesh[j + 1] <= 1)
    }
  })
  test(id + ' fits the phone and desktop stage throughout a revolution', () => {
    for (const [w, h] of [
      [320, 165],
      [1020, 395],
    ]) {
      assert.deepEqual(frameFor(index, 0, w, h), frameFor(index, 360, w, h))
      for (let deg = 0; deg < 360; deg += 5) {
        const f = frameFor(index, deg, w, h)
        let edge = Infinity
        for (let j = 0; j < mesh.length; j += 6) {
          const x = mesh[j],
            y = mesh[j + 1],
            z = mesh[j + 2]
          const zoom = f.scale / (f.distance + f.sin * x - f.cos * z)
          const u = f.x + (f.cos * x + f.sin * z) * zoom,
            v = f.y + (f.eye - y) * zoom
          edge = Math.min(edge, u, w - u, v, h - v)
        }
        assert.ok(edge >= 0, `Clipped at ${deg}° on a ${w} × ${h} screen`)
      }
    }
  })
  test(id + ' software renderer produces a visible changing view and returns to the same pose', () => {
    const w = 160,
      h = 88
    const texture = new Uint8ClampedArray(128 * 128 * 4).fill(216)
    const depth = new Float32Array(w * h)
    function render(angle) {
      const image = new Uint8ClampedArray(w * h * 4)
      raster(mesh, frameFor(index, angle, w, h), texture, 128, 128, image, depth, w, h)
      assert.equal(image[3], 0)
      assert.equal(image[((w * h) / 2 + w / 2) * 4 + 3], 255)
      return image
    }
    const start = render(0)
    assert.notDeepEqual(render(90), start)
    assert.notDeepEqual(render(180), start)
    assert.deepEqual(render(360), start)
  })
}
