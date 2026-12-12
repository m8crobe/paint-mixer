import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TubeStroke } from '../src/tube'
import { absorb, rgb } from '../src/color'
import { Field, W } from '../src/graphics/field'

test('a stationary tube preserves 0.1 g drops and accounts for delayed timers exactly once', () => {
  const drops: number[] = []
  const stroke = new TubeStroke({ x: 2, y: 5 }, (x, y, g) => {
    assert.equal(x, 2)
    assert.equal(y, 5)
    drops.push(g)
  })
  assert.equal(stroke.update(0, 2, 5), 1)
  assert.equal(stroke.update(530, 2, 5), 5)
  assert.equal(stroke.update(495, 2, 5), 0)
  stroke.finish()
  stroke.finish()
  assert.equal(drops.length, 6)
  for (const mass of drops) assert.ok(Math.abs(mass - 0.1) < 1e-10)
})

test('even a sub-tick drag follows bends and keeps the previous pigment intact', () => {
  const field = new Field()
  field.deposit(120, 100, '#09A9FA', 3)
  const stroke = new TubeStroke({ x: 60, y: 100 }, (x, y, g) => field.deposit(x, y, '#F20B21', g))
  stroke.update(0, 60, 100)
  stroke.update(5, 120, 100)
  stroke.update(10, 120, 160)
  stroke.finish()
  assert.equal(stroke.doses, 1)
  // Inspect the actual upper layer. sampleAt casts an oblique ray that can
  // cross the edge of a narrow trail on a thicker pool.
  field.takeDamage(true)
  const red = rgb('#F20B21').map((channel) => Math.fround(absorb(channel)))
  const surface = (x: number, y: number) =>
    Array.from(field.surface.slice(4 * (y * W + x) + 1, 4 * (y * W + x) + 4))
  for (let i = 5; i < 60; i += 5) {
    assert.deepEqual(surface(60 + i, 100), red)
    assert.deepEqual(surface(120, 100 + i), red)
  }
  assert.notEqual(field.sampleAt(90, 130), '#F20B21')
  const masses = field.pigmentMasses()
  assert.ok(Math.abs(masses[0].grams - 3) < 1e-5)
  assert.ok(Math.abs(masses[1].grams - 0.1) < 1e-5)
})

test('sampling rate does not change metered or settled mass and a timer between moves leaves no bead', () => {
  for (const dt of [5, 10, 20, 40, 100]) {
    const field = new Field()
    const stroke = new TubeStroke({ x: 80, y: 175 }, (x, y, g) => field.deposit(x, y, '#F20B21', g))
    stroke.update(0, 80, 175)
    for (let t = dt; t <= 1200; t += dt) {
      if (t % 100 === 0 && dt < 50) stroke.update(t, 80 + (t - dt) * 0.4, 175)
      stroke.update(t, 80 + t * 0.4, 175)
    }
    stroke.finish()
    while (field.moving) field.advance()
    assert.equal(stroke.doses, 13)
    assert.ok(Math.abs(field.pigmentMasses()[0].grams - 1.3) < 1e-5)
    for (let x = 83; x < 560; x++)
      assert.equal(field.sampleAt(x, 175), '#F20B21', dt + ' ms, x=' + x)
  }
})

test('sparse 100 ms motion covers the entire path without intermediate beads', () => {
  const field = new Field()
  const stroke = new TubeStroke({ x: 136, y: 194 }, (x, y, g) => field.deposit(x, y, '#F20B21', g))
  stroke.update(0, 136, 194)
  for (let i = 0; i < 3; i++) {
    const x = 136 + 102 * (i + 1)
    stroke.update(i * 100, x, 194)
    stroke.update(i * 100 + 50, x, 194)
    stroke.update(i * 100 + 100, x, 194)
  }
  stroke.finish()
  while (field.moving) field.advance()
  assert.ok(Math.abs(field.pigmentMasses()[0].grams - 0.4) < 1e-5)
  for (let x = 136; x <= 442; x++) assert.equal(field.sampleAt(x, 194), '#F20B21', 'x=' + x)
})

test('extreme flicks leave finite heights and preserve the full tenth of a gram', () => {
  const field = new Field()
  const stroke = new TubeStroke({ x: 80.5, y: 202.5 }, (x, y, g) =>
    field.deposit(x, y, '#F20B21', g),
  )
  stroke.update(0, 80.5, 202.5)
  for (let i = 1; i <= 4; i++)
    stroke.update(20 * i, 80.5 + i * 125.8, 202.5 + 68 * Math.sin((i * Math.PI) / 2))
  stroke.finish()
  for (let i = 0; i < 30; i++) field.advance()
  assert.ok(field.data.every(Number.isFinite))
  assert.ok(Math.abs(field.pigmentMasses()[0].grams - 0.1) < 1e-5)
})
