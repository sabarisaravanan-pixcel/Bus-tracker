import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, examples, validate, payload, sampleLogin } from '../src/access.ts'

test('passenger example normalizes email and does not return a password', () => {
  const profile = sampleLogin('passenger', { ...examples.passenger, email: '  RIDE@example.com ' })
  assert.deepEqual(profile, { role: 'passenger', demo: true, email: 'ride@example.com' })
})
test('invalid or incomplete passenger login never authenticates', () => {
  assert.deepEqual(validate('passenger', blank), { email: 'required', password: 'required' })
  assert.equal(validate('passenger', { ...blank, email: 'abc' }).email, 'email')
  assert.equal(sampleLogin('passenger', { ...examples.passenger, password: 'wrong' }), null)
  assert.equal(
    validate('passenger', { ...examples.passenger, password: 'short' }, true).password,
    'length',
  )
})
test('crew must match the driver and conductor pair as well as the password', () => {
  for (const field of ['driver', 'conductor', 'password']) {
    assert.equal(sampleLogin('conductor', { ...examples.conductor, [field]: '0' }), null)
  }
  assert.equal(sampleLogin('conductor', { ...examples.conductor, driver: 'd095' }).role, 'conductor')
  assert.equal(validate('conductor', { ...examples.conductor, driver: 'no spaces' }).driver, 'format')
})
test('irrelevant fields are never sent across roles', () => {
  const d = { ...examples.conductor, email: 'test@example.com' }
  assert.equal('email' in payload('conductor', d), false)
  assert.equal('driver' in payload('passenger', d), false)
})
