import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { languageNames, readLocale, translations } from '../src/i18n.ts'
import { busIndex, paints, swipeDirection } from '../src/bus/paints.ts'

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

test('gallery wraps at both ends and ignores taps and vertical scrolling', () => {
  assert.equal(busIndex(-1), 2)
  assert.equal(busIndex(3), 0)
  assert.equal(busIndex(1), 1)
  assert.equal(swipeDirection(3, 1), 0)
  assert.equal(swipeDirection(-50, 80), 0)
  assert.equal(swipeDirection(-70, 20), 1)
  assert.equal(swipeDirection(65, 4), -1)
})
