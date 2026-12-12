export type RGB = [number, number, number]
export type Portion = { hex: string; grams: number }
export const pigments = [
  ['#EF6546', 'Vermilion', '주홍'],
  ['#E8AB58', 'Yellow ochre', '황토'],
  ['#F0D87E', 'Naples yellow', '나폴리 옐로'],
  ['#729274', 'Sage green', '세이지 그린'],
  ['#428F92', 'Viridian teal', '청록'],
  ['#425FB3', 'Ultramarine', '울트라마린'],
  ['#9982BE', 'Soft violet', '연보라'],
  ['#C87E9A', 'Dusty rose', '말린 장미'],
  ['#84594B', 'Burnt umber', '암갈색'],
  ['#373B45', 'Payne’s grey', '페인스 그레이'],
  ['#B7B8B2', 'Silver grey', '은회색'],
  ['#F3E7CD', 'Titanium cream', '크림 화이트'],
] as const
const lacquer = [
  ['#F20B21', 'Lacquer red', '레드'],
  ['#09A9FA', 'Sky blue', '스카이 블루'],
  ['#C12BE8', 'Violet', '바이올렛'],
] as const
export const studioNames: readonly (readonly string[])[] = [
  ...pigments,
  ...lacquer,
  ['#000000', 'Black', '검정'],
  ['#FFFFFF', 'White', '흰색'],
  ['#FF0000', 'Red', '빨강'],
  ['#00FF00', 'Lime', '라임'],
  ['#0000FF', 'Blue', '파랑'],
  ['#808080', 'Grey', '회색'],
  ['#FFDD00', 'Yellow', '노랑'],
  ['#FF8900', 'Orange', '주황'],
  ['#715BB2', 'Purple', '보라'],
  ['#D68874', 'Terracotta', '테라코타'],
  ['#AC8C8F', 'Rose taupe', '로즈 토프'],
  ['#997F8B', 'Dusty mauve', '더스티 모브'],
  ['#AB9382', 'Warm taupe', '웜 토프'],
  ['#797267', 'Warm stone', '웜 스톤'],
  ['#AC7782', 'Muted rose', '로즈'],
  ['#CEAA8F', 'Sand', '모래색'],
  ['#8497AC', 'Slate blue', '슬레이트 블루'],
  ['#7AAAC5', 'Sky blue', '하늘색'],
  ['#223765', 'Navy', '남색'],
  ['#4D6445', 'Olive', '올리브'],
  ['#77413B', 'Brick', '벽돌색'],
  ['#F6BDA6', 'Peach', '복숭아색'],
  ['#FDBDCD', 'Pink', '분홍'],
  ['#624E70', 'Plum', '자두색'],
]
export const normalizeHex = (input: string) =>
  /^#?[a-f\d]{6}$/i.test(input.trim()) ? '#' + input.trim().replace('#', '').toUpperCase() : null
export const rgb = (hex: string): RGB =>
  [1, 3, 5].map((n) => parseInt(hex.slice(n, n + 2), 16)) as RGB
export const hexOf = (c: RGB) =>
  '#' +
  c
    .map((n) =>
      Math.round(Math.max(0, Math.min(255, n)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
    .toUpperCase()
export const absorb = (v: number) => {
  const r = Math.max(1 / 4096, v / 255)
  return (1 - r) ** 2 / (2 * r)
}
export const reflect = (ks: number) => 255 / (1 + ks + Math.sqrt(ks * (ks + 2)))
export function mix(parts: Portion[], model: 'km' | 'geometric' = 'km'): string | null {
  const total = parts.reduce((s, p) => s + p.grams, 0)
  if (!total) return null
  if (parts.every((p) => p.hex === parts[0].hex)) return parts[0].hex
  const coefficients: RGB = [0, 0, 0]
  for (const p of parts)
    rgb(p.hex).forEach(
      (v, i) =>
        (coefficients[i] +=
          (p.grams / total) * (model === 'km' ? absorb(v) : Math.log(Math.max(1 / 4096, v / 255)))),
    )
  return hexOf(coefficients.map((v) => (model === 'km' ? reflect(v) : 255 * Math.exp(v))) as RGB)
}
export function linearRgb(hex: string) {
  return rgb(hex).map((v) => {
    const t = v / 255
    return t <= 0.04045 ? t / 12.92 : ((t + 0.055) / 1.055) ** 2.4
  })
}
export function oklab([r, g, b]: number[]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b),
    m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b),
    s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}
const lookup = studioNames.map(([hex, en, ko]) => ({ hex, en, ko, lab: oklab(linearRgb(hex)) }))
export function nearest(hex: string) {
  const value = oklab(linearRgb(hex))
  const dist = (p: (typeof lookup)[number]) => p.lab.reduce((s, v, i) => s + (v - value[i]) ** 2, 0)
  return lookup.reduce((a, b) => (dist(a) <= dist(b) ? a : b))
}
export function hsl(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => v / 255),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    l = (max + min) / 2
  const h = !d ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [
    Math.round((h * 60 + 360) % 360) % 360,
    Math.round((d ? d / (1 - Math.abs(2 * l - 1)) : 0) * 100),
    Math.round(l * 100),
  ]
}
export const sample: Portion[] = [
  { hex: lacquer[0][0], grams: 7 },
  { hex: lacquer[1][0], grams: 7 },
  { hex: lacquer[2][0], grams: 12 },
]
