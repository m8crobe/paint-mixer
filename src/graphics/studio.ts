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
  if (x >= 1 + softness || y >= 1 + softness) return 0
  const d = Math.sqrt(Math.sqrt(x * x * x * x + y * y * y * y))
  return 1 - smooth(1 - softness, 1 + softness, d)
}
function studioRadiance(x: number, y: number, broad: boolean) {
  const dx = x - 0.4,
    dy = y + 0.7
  const u = 0.87 * dx + 0.493 * dy,
    v = -0.493 * dx + 0.87 * dy
  const stripU = 0.37 * (x + 0.84) + 0.929 * (y - 0.19)
  const stripV = -0.929 * (x + 0.84) + 0.37 * (y - 0.19)
  if (broad) {
    // A wider image of the same softbox for ridges smaller than the pixel footprint.
    return 0.03 + 15 * panel(u, v, 0.61, 0.28, 0.87) + 2.1 * panel(stripU, stripV, 0.52, 0.155, 0.9)
  }
  const key = panel(u, v, 0.61, 0.104, 0.31 + 0.33 * smooth(-0.1, 0.08, v))
  const hotspot =
    (0.46 + 0.54 * Math.exp(-((u - 0.16) ** 2 / 0.34))) * (1 - 0.66 * smooth(-0.09, 0.15, v))
  const strip = panel(stripU, stripV, 0.52, 0.061, 0.67)
  const bounce = 0.24 * Math.exp(-((x + 0.69) ** 2 / 0.22 + (y + 0.27) ** 2 / 0.73))
  // A diffuser surrounding the key light softens the transition
  // onto steep, curved ridges without washing out the centre of a flat pool.
  const diffuser = panel(u, v, 0.67, 0.164, 0.55)
  return 0.012 + bounce + key * (3 + 103 * hotspot) + 6 * diffuser * hotspot + 12 * strip
}
// Interleave the sharp and filtered radiance so WebGL needs a single lookup.
export const lightPlane = new Uint8Array(LIGHT_SIZE * LIGHT_SIZE * 2)
for (let i = 0; i < LIGHT_SIZE * LIGHT_SIZE; i++) {
  const x = ((((i % LIGHT_SIZE) + 0.5) / LIGHT_SIZE) * 2 - 1) * LIGHT_EXTENT
  const y = (((Math.floor(i / LIGHT_SIZE) + 0.5) / LIGHT_SIZE) * 2 - 1) * LIGHT_EXTENT
  for (let c = 0; c < 2; c++)
    lightPlane[2 * i + c] = Math.round(
      (255 * Math.log2(1 + studioRadiance(x, y, c === 1))) / LIGHT_STOPS,
    )
}
const radiance = Float32Array.from({ length: 256 }, (_, i) => 2 ** ((i * LIGHT_STOPS) / 255) - 1)
// Linear-filter the same logarithmic texture used by WebGL.
export function reflectedLight(x: number, y: number, spread = 0) {
  const u = Math.max(0, Math.min(LIGHT_SIZE - 1, (x / (2 * LIGHT_EXTENT) + 0.5) * LIGHT_SIZE - 0.5))
  const v = Math.max(0, Math.min(LIGHT_SIZE - 1, (y / (2 * LIGHT_EXTENT) + 0.5) * LIGHT_SIZE - 0.5))
  const i = Math.floor(u),
    j = Math.floor(v),
    fx = u - i,
    fy = v - j
  const k = (j * LIGHT_SIZE + i) * 2,
    ix = (Math.min(i + 1, LIGHT_SIZE - 1) - i) * 2
  const iy = (Math.min(j + 1, LIGHT_SIZE - 1) - j) * LIGHT_SIZE * 2
  const a = lightPlane[k] + fx * (lightPlane[k + ix] - lightPlane[k])
  const b = lightPlane[k + iy] + fx * (lightPlane[k + iy + ix] - lightPlane[k + iy])
  let level = a + fy * (b - a)
  if (spread > 0) {
    const c = lightPlane[k + 1] + fx * (lightPlane[k + ix + 1] - lightPlane[k + 1])
    const d = lightPlane[k + iy + 1] + fx * (lightPlane[k + iy + ix + 1] - lightPlane[k + iy + 1])
    level += spread * (c + fy * (d - c) - level)
  }
  const low = Math.min(254, Math.floor(level))
  return radiance[low] + (level - low) * (radiance[low + 1] - radiance[low])
}
