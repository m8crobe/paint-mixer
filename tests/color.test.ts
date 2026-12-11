import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mix, sample, nearest, hsl, pigments, normalizeHex } from '../src/color'
test('weighted reference mixture and alternate model', () => {
  assert.equal(mix(sample), '#1C1B4E')
  assert.equal(mix(sample, 'geometric'), '#5A2B8C')
  const original = [
    { hex: '#EF6546', grams: 12 },
    { hex: '#425FB3', grams: 8 },
    { hex: '#F3E7CD', grams: 6 },
  ]
  assert.equal(mix(original), '#746E64')
  assert.equal(mix(original, 'geometric'), '#A17878')
})
test('mass units, input order and batch splitting preserve both predictions', () => {
  for (const model of ['km', 'geometric'] as const) {
    const reference = mix(sample, model)
    assert.equal(mix([...sample].reverse(), model), reference)
    assert.equal(
      mix(
        sample.map((p) => ({ ...p, grams: p.grams * 10 })),
        model,
      ),
      reference,
    )
    assert.equal(
      mix(
        sample.flatMap((p) => [p, p].map((v) => ({ ...v, grams: v.grams / 2 }))),
        model,
      ),
      reference,
    )
    assert.notEqual(
      mix(
        sample.map((p, i) => ({ ...p, grams: p.grams * (i + 1) })),
        model,
      ),
      reference,
    )
  }
})
test('empty recipe and pure pigments including black and white', () => {
  assert.equal(mix([]), null)
  for (const hex of ['#000000', '#FFFFFF', '#12FF00', '#FF00FF'])
    assert.equal(mix([{ hex, grams: 1 }]), hex)
})
test('exact bilingual swatches have zero perceptual distance', () => {
  for (const [c, en, ko] of pigments) {
    assert.equal(nearest(c).en, en)
    assert.equal(nearest(c).ko, ko)
  }
  assert.equal(nearest('#EE6546').en, 'Vermilion')
})
test('hex normalization and HSL endpoints', () => {
  assert.equal(normalizeHex(' ab12ef '), '#AB12EF')
  for (const h of ['#GG0000', '#F00', '#1234567', '']) assert.equal(normalizeHex(h), null)
  assert.deepEqual(hsl('#FFFFFF'), [0, 0, 100])
  assert.deepEqual(hsl('#FF0000'), [0, 100, 50])
  assert.deepEqual(hsl('#0000FF'), [240, 100, 50])
})
