import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reflectedLight } from '../src/graphics/studio'

test('the bright interior of the softbox remains continuous above six stops', () => {
  // Sample a line through the diffuser. A wrapped byte creates a dark gap
  // right where the panel exceeds the six-stop encoding range.
  for (let u = 0; u <= 0.32; u += 0.01) {
    const light = reflectedLight(0.4 + 0.87 * u + 0.493 * 0.055, -0.7 + 0.493 * u - 0.87 * 0.055)
    assert.ok(light > 63 && light < 127)
  }
  assert.ok(reflectedLight(-2.4, 2.4) < 0.1)
})
