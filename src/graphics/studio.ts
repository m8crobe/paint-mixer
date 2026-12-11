// Radiance on the plane above the palette. Values describe studio lights,
// not paint pixels. Both renderers look these up with a reflected camera ray.
export const LIGHT_SIZE = 256
export const LIGHT_EXTENT = 2.4
export const LIGHT_STOPS = 7
function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
function panel(u: number, v: number, length: number, width: number, softness: number) {
  const x = Math.abs(u / length),
    y = Math.abs(v / width)
  // Rounded corners on the diffuser, feathered by the coat's roughness.
  const d = (x ** 4 + y ** 4) ** 0.25
  return 1 - smooth(1 - softness, 1 + softness, d)
}
function studioRadiance(x: number, y: number) {
  const dx = x - 0.4,
    dy = y + 0.7
  const u = 0.87 * dx + 0.493 * dy,
    v = -0.493 * dx + 0.87 * dy
  const key = panel(u, v, 0.62, 0.112, 0.18 + 0.32 * smooth(-0.1, 0.08, v))
  const hotspot =
    (0.46 + 0.54 * Math.exp(-((u - 0.16) ** 2 / 0.34))) * (1 - 0.66 * smooth(-0.09, 0.15, v))
  const strip = panel(
    0.37 * (x + 0.84) + 0.929 * (y - 0.19),
    -0.929 * (x + 0.84) + 0.37 * (y - 0.19),
    0.52,
    0.044,
    0.39,
  )
  const bounce = 0.24 * Math.exp(-((x + 0.69) ** 2 / 0.22 + (y + 0.27) ** 2 / 0.73))
  return 0.018 + bounce + key * (5 + 112 * hotspot) + 19 * strip
}
export const lightPlane = Uint8Array.from({ length: LIGHT_SIZE * LIGHT_SIZE }, (_, i) => {
  const x = ((((i % LIGHT_SIZE) + 0.5) / LIGHT_SIZE) * 2 - 1) * LIGHT_EXTENT
  const y = (((Math.floor(i / LIGHT_SIZE) + 0.5) / LIGHT_SIZE) * 2 - 1) * LIGHT_EXTENT
  return Math.round((255 * Math.log2(1 + studioRadiance(x, y))) / LIGHT_STOPS)
})
// Linear-filter the same logarithmic texture used by WebGL.
export function reflectedLight(x: number, y: number) {
  const u = Math.max(0, Math.min(LIGHT_SIZE - 1, (x / (2 * LIGHT_EXTENT) + 0.5) * LIGHT_SIZE - 0.5))
  const v = Math.max(0, Math.min(LIGHT_SIZE - 1, (y / (2 * LIGHT_EXTENT) + 0.5) * LIGHT_SIZE - 0.5))
  const i = Math.floor(u),
    j = Math.floor(v),
    fx = u - i,
    fy = v - j
  const k = j * LIGHT_SIZE + i,
    ix = Math.min(i + 1, LIGHT_SIZE - 1) - i
  const iy = (Math.min(j + 1, LIGHT_SIZE - 1) - j) * LIGHT_SIZE
  const a = lightPlane[k] + fx * (lightPlane[k + ix] - lightPlane[k])
  const b = lightPlane[k + iy] + fx * (lightPlane[k + iy + ix] - lightPlane[k + iy])
  return 2 ** (((a + fy * (b - a)) * LIGHT_STOPS) / 255) - 1
}
