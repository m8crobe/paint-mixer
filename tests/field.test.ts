import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Field, W, H, VOLUME_PER_GRAM } from '../src/graphics/field'
import { FilmFlow } from '../src/graphics/flow'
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

function settle(field: Field) {
  let ticks = 0
  while (field.moving && ticks < 90) {
    field.advance()
    ticks++
  }
  assert.ok(ticks > 0 && !field.moving, 'a disturbed film must come to rest')
}
function profile(field: Field) {
  let wetCells = 0,
    peak = 0
  for (let k = 0; k < field.data.length; k += 4) {
    const h = field.data[k]
    assert.ok(Number.isFinite(h) && h >= 0)
    if (h > 0.2) wetCells++
    peak = Math.max(peak, h)
  }
  return { wetCells, peak }
}
test('a pour spreads after release and a refill grows without hollowing out the middle', () => {
  const field = new Field(),
    x = 442,
    y = 194
  field.deposit(x, y, '#D62F3B', 10)
  const deposited = profile(field),
    mass = totals(field)
  settle(field)
  const rested = profile(field)
  assert.ok(rested.wetCells > deposited.wetCells && rested.peak < deposited.peak)
  totals(field).forEach((v, c) => close(v, mass[c]))
  for (let i = 0; i < 20; i++) {
    field.deposit(x, y, '#D62F3B', 0.3)
    for (let t = 0; t < 3; t++) field.advance()
  }
  settle(field)
  const refilled = profile(field)
  assert.ok(refilled.wetCells > rested.wetCells && refilled.peak > rested.peak)
  assert.ok(field.data[(y * W + x) * 4] > 0.8 * refilled.peak)
  totals(field).forEach((v, c) => close(v, 1.6 * mass[c]))
  const still = field.data.slice()
  field.advance()
  assert.deepEqual(field.data, still)
})
test('separate wet fronts meet under flow and retain all three absorption bands', () => {
  const field = new Field(),
    y = 170,
    left = 220,
    right = 314
  field.deposit(left, y, '#ECA955', 2)
  field.deposit(right, y, '#459BD6', 2)
  const dryGap = () => {
    for (let x = left; x <= right; x++) if (field.data[(y * W + x) * 4] < 0.2) return true
    return false
  }
  assert.ok(dryGap())
  const before = totals(field)
  settle(field)
  assert.equal(dryGap(), false)
  field.stroke(right + 10, y, right - left + 20, 0, true)
  settle(field)
  totals(field).forEach((v, c) => close(v, before[c]))
  field.deposit(0, 0, '#302244', 2)
  field.clear()
  assert.equal(field.moving, false)
  field.advance()
  assert.equal(totals(field)[0], 0)
})

test('refolding a two-colour pool progressively reduces its mass-weighted concentration variance', (t) => {
  const f = new Field()
  f.deposit(0.65 * W, 0.48 * H, '#D62F3B', 16)
  f.deposit(0.51 * W, 0.48 * H, '#008FCB', 9)
  settle(f)
  const before = totals(f)
  const mean = before[2] / before[0]
  function variance() {
    let sum = 0
    for (let k = 0; k < f.data.length; k += 4) sum += f.data[k] * (f.data[k + 2] - mean) ** 2
    return sum / before[0]
  }
  const path = [
    [0.49, 0.48],
    [0.52, 0.53],
    [0.58, 0.47],
    [0.65, 0.41],
    [0.7, 0.46],
  ]
  const initial = variance()
  let first = 0
  for (let pass = 0; pass < 7; pass++) {
    const points = (pass % 2 ? [...path].reverse() : path).map(([x, y], i) => [
      x * W,
      (y + (pass === 0 ? 0 : (i === 2 ? 0.1 : 0.025) * (pass % 2 ? 1 : -1))) * H,
    ])
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i]
      f.stroke(x, y, x - points[i - 1][0], y - points[i - 1][1], true)
    }
    settle(f)
    if (pass === 0) first = variance() / initial
  }
  const seventh = variance() / initial
  assert.ok(first < 1 && seventh < first)
  totals(f).forEach((v, c) => close(v, before[c]))
  t.diagnostic(
    'Relative concentration variance, initial / one / seven strokes = 1 / ' +
      first.toFixed(4) +
      ' / ' +
      seventh.toFixed(4),
  )
})

test('a nearby impact leaves the current outside its circular reach untouched', () => {
  function stepped(secondPour: boolean) {
    const size = 144
    const flow = new FilmFlow(size, size)
    const data = new Float32Array(size * size * 4)
    for (let k = 0; k < data.length; k += 4) data[k] = 1
    flow.impact(64, 64, 28, 1)
    // (72,72) lies in the second impact's bounding box, outside the circle.
    if (secondPour) flow.impact(108, 108, 25, 1)
    flow.step(data)
    return data
  }
  const alone = stepped(false),
    adjacent = stepped(true)
  for (let y = 71; y < 74; y++)
    for (let x = 71; x < 74; x++) {
      const k = (144 * y + x) * 4
      assert.ok(Math.abs(alone[k] - adjacent[k]) < 1e-6)
    }
})

test('layered doses, knife entrainment and whole-palette mixing conserve every source', () => {
  const f = new Field()
  f.deposit(260, 190, '#EF3421', 12)
  f.deposit(260, 190, '#09A9FA', 2)
  f.deposit(540, 140, '#A152FF', 4)
  const settle = () => {
    while (f.moving) f.advance()
  }
  settle()
  assert.equal(f.sampleAt(260, 190), '#09A9FA')
  assert.equal(f.sampleAt(540, 140), '#A152FF')
  assert.equal(f.sampleAt(10, 10), null)
  const before = f.pigmentMasses()
  for (let i = 0; i < 4; i++) f.stroke(285, 190, 45, 0, true)
  settle()
  assert.notEqual(f.sampleAt(260, 190), '#09A9FA')
  assert.equal(f.sampleAt(540, 140), '#A152FF')
  const expected = mix(before)
  f.mixAll()
  settle()
  for (const x of [265, 540]) assert.equal(f.sampleAt(x, x === 265 ? 190 : 140), expected)
  f.pigmentMasses().forEach((p, i) => close(p.grams, before[i].grams))
  f.deposit(265, 190, '#FFEE11', 1)
  assert.equal(f.sampleAt(265, 190), '#FFEE11')
})

test('partial automatic mixing can be interrupted by a fresh opaque layer', () => {
  const f = new Field()
  const deposits = [
    { hex: '#FF1088', grams: 7 },
    { hex: '#AACC4A', grams: 3 },
    { hex: '#4782EA', grams: 2 },
  ]
  for (const p of deposits) f.deposit(250, 180, p.hex, p.grams)
  while (f.moving) f.advance()
  assert.equal(f.sampleAt(250, 180), deposits[2].hex)
  f.mixAll()
  for (let t = 0; t < 8; t++) f.advance()
  f.pigmentMasses().forEach((p, i) => close(p.grams, deposits[i].grams))
  f.deposit(250, 180, '#4782EA', 1)
  while (f.moving) f.advance()
  assert.equal(f.sampleAt(250, 180), '#4782EA')
  f.pigmentMasses().forEach((p, i) => close(p.grams, deposits[i].grams + (i === 2 ? 1 : 0)))
})
