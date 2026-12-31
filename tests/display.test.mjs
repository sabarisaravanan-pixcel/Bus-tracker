import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { languageNames, readLocale, translations } from '../src/i18n.ts'
import { paints, HOME } from '../src/bus/paints.ts'
import { materialColor, place } from '../src/bus/scene.ts'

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

test('default city bus and all paints include a cover and a matching 6 by 6 turntable', () => {
  assert.deepEqual(paints[0], { body: '#ffbb04', trim: '#e4101b' })
  for (const i of paints.keys()) {
    for (const tone of ['primary', 'trim', 'lettering'])
      assert.ok(materialColor(tone, i).every((v) => v >= 0 && v <= 1))
    for (const [type, w, h] of [
      ['cover', 2268, 900],
      ['spin', 6 * 756, 6 * 300],
    ]) {
      const data = readFileSync(new URL('../public/bus/' + type + '-' + i + '.webp', import.meta.url))
      assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X')
      assert.equal(data.readUIntLE(24, 3) + 1, w)
      assert.equal(data.readUIntLE(27, 3) + 1, h)
    }
  }
})

test('the camera returns to its initial position on a full turn', () => {
  const first = place(HOME)
  assert.ok(first.position.distanceTo(place(HOME + Math.PI * 2).position) < 1e-10)
  assert.ok(first.position.distanceTo(place(HOME + Math.PI).position) > 20)
})
