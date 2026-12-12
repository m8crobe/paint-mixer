import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Field, W, H } from '../src/graphics/field'
import { Geometry } from '../src/graphics/geometry'
import { reflectedLight } from '../src/graphics/studio'

test('the optical cache matches a fresh reconstruction at borders and after several inputs per frame', () => {
  const field = new Field()
  const cache = new Geometry()
  cache.update(field.surface, field.takeDamage(true)!)
  function verify() {
    const dirty = field.takeDamage(false)
    assert.ok(dirty)
    const partial = cache.update(field.surface, dirty)
    const before = field.surface.slice()
    const whole = field.takeDamage(true)!
    assert.deepEqual(field.surface, before)
    assert.deepEqual(partial, new Geometry().update(field.surface, whole))
    assert.equal(field.takeDamage(false), null)
  }
  field.deposit(0, 0, '#FF2222', 0.1)
  field.deposit(W - 1, H - 1, '#123456', 0.5)
  field.advance()
  verify()
  field.deposit(W / 2, H / 2, '#12AA34', 5)
  field.deposit(W / 2 + 20, H / 2, '#01053A', 2)
  verify()
  field.stroke(W / 2 + 20, H / 2 + 20, 41, 34, true)
  field.advance()
  verify()
  field.mixAll()
  while (field.moving) field.advance()
  verify()
  field.clear()
  verify()
})
test('the picker sees a pending layer without consuming damage, and settled paint sleeps', () => {
  const field = new Field()
  field.takeDamage(true)
  field.deposit(320, 180, '#A955EF', 0.1)
  assert.equal(field.sampleAt(320, 180), '#A955EF')
  assert.equal(field.surface[(180 * W + 320) * 4], 0)
  const area = field.takeDamage(false)!
  assert.ok(area.right - area.left < 100)
  assert.ok(field.surface[(180 * W + 320) * 4] > 0)
  while (field.moving) field.advance()
  field.takeDamage(false)
  field.stroke(30, 30, 12, 9)
  field.advance()
  assert.equal(field.takeDamage(false), null)
})
test('steep ridges spread the key light while keeping flat centres saturated', () => {
  const key = reflectedLight(0.4, -0.7)
  const spread = reflectedLight(0.4, -0.7, 1)
  assert.ok(key > spread && spread > 10)
  assert.ok(reflectedLight(0.3, -0.526, 1) > reflectedLight(0.3, -0.526))
  assert.ok(reflectedLight(0, -0.28) < 0.1)
})
