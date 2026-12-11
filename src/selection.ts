import { hexOf, normalizeHex, rgb, type RGB } from './color'

export function parseColorCode(value: string) {
  const hex = normalizeHex(value)
  if (hex) return hex
  const match = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(value.trim())
  if (!match) return null
  const channels = match.slice(1).map(Number) as RGB
  return channels.every((v) => v <= 255) ? hexOf(channels) : null
}
export function fromHSV(h: number, s: number, v: number) {
  const value = (n: number) => {
    const k = (n + h / 60) % 6
    return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)))
  }
  return hexOf([value(5), value(3), value(1)])
}
export function selection(hex: string) {
  const bytes = rgb(hex),
    [r, g, b] = bytes.map((c) => c / 255)
  const v = Math.max(r, g, b),
    delta = v - Math.min(r, g, b)
  const hue =
    delta === 0
      ? 0
      : (v === r ? (g - b) / delta : v === g ? (b - r) / delta + 2 : (r - g) / delta + 4) * 60
  return {
    hex,
    text: hex,
    channels: bytes.map(String),
    hue: (hue + 360) % 360,
    sat: v ? delta / v : 0,
    value: v,
    valid: true,
  }
}
export function loadSwatches(key: string): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(list)
      ? [
          ...new Set(
            list.flatMap((c) =>
              typeof c === 'string' && normalizeHex(c) ? [normalizeHex(c)!] : [],
            ),
          ),
        ]
      : []
  } catch {
    return []
  }
}
