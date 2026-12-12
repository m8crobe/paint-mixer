import { studioNames, linearRgb, oklab, nearest } from './color'
import { cieLab, deltaE2000 } from './deltaE'

export type NamedColor = { hex: string; en: string; ko: string }
export type Match = { primary: NamedColor; similar: NamedColor[] }
export type Catalog = { size: number; find: (hex: string) => Match }

export const fallbackCatalog: Catalog = {
  size: studioNames.length,
  find: (hex) => ({ primary: nearest(hex), similar: [] }),
}

const candidates = 128
const maxCached = 512
const rowCount = 31992

// Keep just the nearest Oklab candidates. Stable ordering also breaks ties.
function shortlist(coords: Float64Array, [l, a, b]: number[]) {
  const best = new Float64Array(candidates).fill(Infinity)
  const indices = new Uint32Array(candidates)
  for (let i = 0; i < coords.length; i += 3) {
    const d = (coords[i] - l) ** 2 + (coords[i + 1] - a) ** 2 + (coords[i + 2] - b) ** 2
    if (d >= best[candidates - 1]) continue
    let pos = candidates - 1
    while (pos > 0 && d < best[pos - 1]) {
      best[pos] = best[pos - 1]
      indices[pos] = indices[pos - 1]
      pos--
    }
    best[pos] = d
    indices[pos] = i / 3
  }
  return indices
}

export async function buildCatalog(text: string): Promise<Catalog> {
  const rows = text.trimEnd().split(/\r?\n/)
  if (rows.length !== rowCount) throw new Error('Incomplete color catalog')
  const entries: NamedColor[] = []
  const exact = new Map<string, NamedColor>()
  const coords = new Float64Array((rowCount + studioNames.length) * 3)
  const labs: number[][] = []
  function add(hex: string, en: string, ko = '') {
    const color = { hex, en, ko }
    const linear = linearRgb(hex)
    coords.set(oklab(linear), 3 * entries.length)
    labs.push(cieLab(linear))
    entries.push(color)
    exact.set(hex, color)
  }
  for (const [hex, en, ko] of studioNames) add(hex, en, ko)
  // Yield between chunks so the working palette stays interactive during initialization.
  let start = performance.now()
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (!/^[0-9A-F]{6}\t[^\t<>]+$/.test(row)) throw new Error('Invalid color row')
    const hex = '#' + row.slice(0, 6)
    const existing = exact.get(hex)
    if (!existing) add(hex, row.slice(7))
    else if (!existing.ko) throw new Error('Duplicate color')
    if (i % 256 === 255 && performance.now() - start > 4) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      start = performance.now()
    }
  }
  const index = coords.subarray(0, entries.length * 3)
  const cache = new Map<string, Match>()
  function find(input: string) {
    const hex = input.toUpperCase()
    const hit = cache.get(hex)
    if (hit) {
      cache.delete(hex)
      cache.set(hex, hit)
      return hit
    }
    const linear = linearRgb(hex)
    const target = cieLab(linear)
    const ranked = Array.from(shortlist(index, oklab(linear)), (i) => ({
      color: entries[i],
      distance: deltaE2000(target, labs[i]),
    })).sort((a, b) => a.distance - b.distance)
    const primary = exact.get(hex) ?? ranked[0].color
    const similar: NamedColor[] = []
    const used = new Set([primary.en.toLowerCase()])
    for (const { color } of ranked) {
      const name = color.en.toLowerCase()
      if (used.has(name)) continue
      similar.push(color)
      used.add(name)
      if (similar.length === 3) break
    }
    const result = { primary, similar }
    if (cache.size === maxCached) cache.delete(cache.keys().next().value!)
    cache.set(hex, result)
    return result
  }
  return { size: entries.length, find }
}
