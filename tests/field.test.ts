import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Field, W, H, VOLUME_PER_GRAM } from '../src/graphics/field'
import { hexOf, reflect, mix, sample, type RGB } from '../src/color'
function totals(f: Field) {
  const sums = [0, 0, 0, 0]
  for (let k = 0; k < f.data.length; k += 4) {
    const h = f.data[k]
    sums[0] += h
    for (let c = 1; c <= 3; c++) sums[c] += h * f.data[k + c]
  }
  return sums
}
function close(a: number, b: number) {
  assert.ok(Math.abs(a - b) < Math.max(1e-6, Math.abs(b) * 2e-6), a + ' vs ' + b)
}
test('sculpted sample integrates to the displayed recipe', () => {
  const f = new Field()
  f.seed()
  const [h, ...ks] = totals(f)
  close(h / VOLUME_PER_GRAM, 26)
  assert.equal(hexOf(ks.map((v) => reflect(v / h)) as RGB), mix(sample))
})
test('deposited volume scales with mass, including near the plate edge', () => {
  const f = new Field()
  f.deposit(0, 0, '#224488', 0.1)
  f.deposit(W - 1, H - 1, '#DD2266', 100)
  close(totals(f)[0] / VOLUME_PER_GRAM, 100.1)
})
for (const fold of [false, true])
  test('knife transports pigment and conserves three bands, fold=' + fold, () => {
    const f = new Field()
    f.deposit(54, 58, '#2945B3', 5)
    f.deposit(72, 63, '#F18841', 2)
    const before = totals(f),
      copy = f.data.slice()
    for (let i = 0; i < 8; i++) {
      f.stroke(80, 66, 42, 12, fold)
      f.stroke(38, 54, -42, -12, fold)
    }
    assert.ok(f.data.some((v, i) => Math.abs(v - copy[i]) > 0.01))
    totals(f).forEach((v, i) => close(v, before[i]))
    f.clear()
    assert.equal(totals(f)[0], 0)
  })
test('cross-boundary stirring reduces pigment concentration variance', () => {
  const f = new Field()
  f.deposit(52, 50, '#FF8050', 2)
  f.deposit(77, 50, '#3058AF', 2)
  const variance = () => {
    const sum = totals(f),
      mean = sum[1] / sum[0]
    let v = 0
    for (let k = 0; k < f.data.length; k += 4) v += f.data[k] * (f.data[k + 1] - mean) ** 2
    return v / sum[0]
  }
  const before = variance()
  for (let pass = 0; pass < 16; pass++) {
    f.stroke(88, 50, 50, 0, true)
    f.stroke(38, 50, -50, 0, true)
  }
  assert.ok(variance() < before * 0.99)
})

for (const fold of [false, true]) {
  test('one straight pull spreads a dab into a thinner bed with raised sides, fold=' + fold, () => {
    const field = new Field()
    field.deposit(260, 200, '#EF6546', 12)
    function measure() {
      let footprint = 0,
        bed = 0,
        sides = 0
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const height = field.data[(y * W + x) * 4]
          if (height > 0.2) footprint++
          const across = Math.abs(y - 200)
          if (across < 8 && x >= 235 && x < 275) bed += height
          if (across > 23 && across < 40 && x >= 240 && x < 335) sides += height
        }
      return { footprint, bed, sides }
    }
    const before = measure()
    field.stroke(345, 200, 120, 0, fold)
    const after = measure()
    assert.ok(after.footprint > before.footprint * 1.1)
    assert.ok(after.bed < before.bed * 0.5)
    assert.ok(after.sides > before.sides * 1.2)
    close(totals(field)[0] / VOLUME_PER_GRAM, 12)
  })
}

test('reloading the sample reproduces the three deposits after another pour', () => {
  const field = new Field()
  field.seed()
  const initial = field.data.slice()
  field.deposit(250, 200, '#C87E9A', 4)
  field.seed()
  assert.deepEqual(field.data, initial)
})

test('a full knife pass along and into an edge preserves all pigment', () => {
  const field = new Field()
  field.deposit(7, 3, '#EF6546', 12)
  field.deposit(26, 9, '#425FB3', 8)
  const initial = totals(field)
  field.stroke(0, 0, -46, -15, true)
  field.stroke(0, 60, 0, 60, false)
  totals(field).forEach((value, band) => close(value, initial[band]))
})
