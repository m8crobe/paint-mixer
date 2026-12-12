// Source: meodai/color-names, MIT, David Aerne. See docs/color-names.md.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const csv = readFileSync(process.argv[2], 'utf8')
assert.equal(
  createHash('sha256').update(csv).digest('hex'),
  'f34bd13b369da0c35475b9008b0693228a0a5fecf59fb2a3eb1c80eea4e72fc9',
  'Review the revision and exclusions before importing new names',
)

// Reviewed individually by HEX to avoid filtering unrelated words or artist names.
const excluded = new Set([
  'b4da55',
  'ffcc88',
  '342c21',
  'e7bd42', // insults or vulgar expressions
  'bb00bb',
  'ee55cc',
  'bb7777',
  'dd77ff',
  'bb11ee', // adult references
  '9bb53c',
  '00ff77',
  '9dc100', // bodily waste
])
const names = new Set()
const colors = new Set()
const rows = []
const [header, ...lines] = csv.trimEnd().split('\n')
assert.equal(header, 'name,hex,good name')
for (const line of lines) {
  const match = /^([^,\t<>]+),#([a-f0-9]{6}),x?$/.exec(line)
  assert.ok(match, 'Unexpected CSV format')
  const [, name, hex] = match
  const key = name.normalize('NFKC').trim().toLowerCase()
  assert.ok(!names.has(key) && !colors.has(hex), 'Duplicate name or HEX')
  names.add(key)
  colors.add(hex)
  if (!excluded.has(hex)) rows.push(hex.toUpperCase() + '\t' + name)
}
assert.equal(rows.length, 31992)
writeFileSync(new URL('../public/color-names-3fbb7b5.txt', import.meta.url), rows.join('\n') + '\n')
