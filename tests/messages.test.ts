import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nearest, pigments, sample, mix } from '../src/color'
import { translate, colorLabel } from '../src/messages'

test('swatches, sample colors and predicted mix retain canonical names in each language', () => {
  for (const hex of [...pigments.map(([hex]) => hex), ...sample.map((p) => p.hex), mix(sample)!]) {
    const name = nearest(hex)
    assert.equal(colorLabel('en', name).full, name.en)
    assert.equal(colorLabel('ko', name).full, name.en + ' · ' + name.ko)
    const ja = colorLabel('ja', name)
    assert.ok(ja.local)
    assert.equal(ja.full, name.en + ' · ' + ja.local)
  }
})
test('dose instructions preserve weight and units in all supported languages', () => {
  for (const lang of ['en', 'ko', 'ja'] as const)
    assert.match(translate(lang, 'place', '12.3'), /12\.3 g/)
})
