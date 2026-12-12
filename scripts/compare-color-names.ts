import { readFileSync } from 'node:fs'
import { buildCatalog } from '../src/colorNames'
import { linearRgb, studioNames, oklab } from '../src/color'
import { cieLab, deltaE2000 } from '../src/deltaE'

const file = readFileSync(new URL('../public/color-names-3fbb7b5.txt', import.meta.url), 'utf8')
const table = new Map(
  file
    .trimEnd()
    .split('\n')
    .map((row) => ['#' + row.slice(0, 6), row.slice(7)]),
)
for (const [hex, name] of studioNames) table.set(hex, name)

const records = [...table].map(([hex, name]) => {
  const rgb = linearRgb(hex)
  return { hex, key: name.toLowerCase(), lab: cieLab(rgb), ok: oklab(rgb) }
})
const inputs = [
  '#E1DBA0',
  '#E2DAA1',
  '#000000',
  '#FFFFFF',
  '#EF6546',
  '#F20B21',
  '#09A9FA',
  '#C12BE8',
  '#808182',
  '#00FFFF',
  '#674BE2',
  '#234555',
  ...Array.from(
    { length: 200 },
    (_, i) => '#' + ((i * 7629913 + 29201) % 16777216).toString(16).padStart(6, '0').toUpperCase(),
  ),
]
function exhaustive(hex: string, metric: 'Oklab' | 'CIEDE2000') {
  const input = linearRgb(hex)
  const ok = oklab(input),
    lab = cieLab(input)
  const best: { hex: string; key: string; d: number }[] = []
  for (const item of records) {
    const d =
      metric === 'CIEDE2000'
        ? deltaE2000(lab, item.lab)
        : (item.ok[0] - ok[0]) ** 2 + (item.ok[1] - ok[1]) ** 2 + (item.ok[2] - ok[2]) ** 2
    if (best.length === 4 && best[3].d <= d) continue
    const index = best.findIndex((e) => e.key === item.key)
    if (index >= 0) {
      if (best[index].d <= d) continue
      best.splice(index, 1)
    }
    best.push({ hex: item.hex, key: item.key, d })
    best.sort((a, b) => a.d - b.d)
    if (best.length > 4) best.pop()
  }
  return best.map((v) => v.hex)
}
function measure(fn: (hex: string) => string[]) {
  const start = performance.now()
  const results = inputs.map(fn)
  return { results, msPerQuery: (performance.now() - start) / inputs.length }
}
const catalog = await buildCatalog(file)
const find = (hex: string) => {
  const { primary, similar } = catalog.find(hex)
  return [primary, ...similar].map((color) => color.hex)
}
const reference = measure((hex) => exhaustive(hex, 'CIEDE2000'))
console.log({ colors: catalog.size, queries: inputs.length })
for (const [method, run] of Object.entries({
  CIEDE2000: reference,
  Oklab: measure((hex) => exhaustive(hex, 'Oklab')),
  hybrid: measure(find),
  cached: measure(find),
})) {
  console.log(method, {
    msPerQuery: run.msPerQuery.toFixed(4),
    first: run.results.filter((v, i) => v[0] === reference.results[i][0]).length,
    topFour: run.results.filter((v, i) => v.join() === reference.results[i].join()).length,
  })
}
