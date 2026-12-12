import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildCatalog, fallbackCatalog } from '../src/colorNames'
import { cieLab, deltaE2000 } from '../src/deltaE'
import { linearRgb, studioNames, mix, sample } from '../src/color'
import { colorLabel } from '../src/messages'

const text = readFileSync(new URL('../public/color-names-3fbb7b5.txt', import.meta.url), 'utf8')
const catalog = await buildCatalog(text)
test('all studio names override collisions, with canonical translations', () => {
  assert.equal(catalog.size, 32024)
  for (const [hex, en, ko] of studioNames) {
    const { primary } = catalog.find(hex)
    assert.deepEqual(primary, { hex, en, ko })
    assert.ok(colorLabel('ja', primary).local)
  }
})
test('CIEDE2000 reference pairs, symmetry and D65 endpoints', () => {
  for (const [a, b, d] of [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 0, 0], [50, -1, 2], 2.3669],
    [[50, 2.49, -0.001], [50, -2.49, 0.0011], 7.2195],
  ] as const) {
    assert.ok(Math.abs(deltaE2000([...a], [...b]) - d) < 0.00005)
    assert.ok(Math.abs(deltaE2000([...b], [...a]) - d) < 0.00005)
  }
  assert.ok(Math.abs(deltaE2000(cieLab([0, 0, 0]), cieLab([1, 1, 1])) - 100) < 1e-8)
})
test('exact, neutral, saturated, near-neutral and predicted result', () => {
  for (const [hex, en] of [
    ['#000000', 'Black'],
    ['#FFFFFF', 'White'],
    ['#00FFFF', 'Cyan'],
    ['#808182', 'Storm Cloud'],
    ['#E3D9A0', 'Russet Green'],
    [mix(sample)!, 'Tetsu-Kon Blue'],
  ]) {
    const match = catalog.find(hex)
    assert.equal(match.primary.en, en)
    assert.equal(match.similar.length, 3)
    assert.equal(new Set([match.primary, ...match.similar].map((c) => c.en.toLowerCase())).size, 4)
    assert.equal(catalog.find(hex.toLowerCase()), match)
  }
  for (const lang of ['ja', 'ko', 'en'] as const)
    assert.equal(colorLabel(lang, catalog.find('#E3D9A0').primary).full, 'Russet Green')
})
test('nearby inputs can share a primary name and have different neighbors', () => {
  for (const [hex, others] of [
    ['#E1DBA0', ['Liminality', 'Bamboo Mat', 'Crystal Yellow']],
    ['#E2DAA1', ['Crystal Yellow', 'Bamboo Mat', 'Green Charm']],
  ] as const) {
    assert.equal(fallbackCatalog.find(hex).primary.en, 'Naples yellow')
    const { primary, similar } = catalog.find(hex)
    assert.equal(primary.hex, '#E3D9A0')
    assert.equal(primary.en, 'Russet Green')
    assert.deepEqual(
      similar.map((s) => s.en),
      others,
    )
    const lab = cieLab(linearRgb(hex))
    const distances = [primary, ...similar].map((c) => deltaE2000(lab, cieLab(linearRgb(c.hex))))
    assert.deepEqual(
      distances,
      distances.slice().sort((a, b) => a - b),
    )
  }
})
test('rejects truncated, malformed and duplicate rows', async () => {
  await assert.rejects(buildCatalog(text.slice(100)), /Incomplete/)
  await assert.rejects(buildCatalog('!' + text), /Invalid/)
  await assert.rejects(buildCatalog(text.replace('A59344', 'C93F38')), /Duplicate/)
})
