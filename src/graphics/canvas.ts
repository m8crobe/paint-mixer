import { Geometry, surface } from './geometry'
import { Field, W, H } from './field'
import { reflect } from '../color'
import { reflectedLight } from './studio'
function ease(low: number, high: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}
function backedPigment(r: number, backing: number, depth: number) {
  if (r > 0.9999) return 1 - (1 - backing) / (1 + depth * (1 - backing))
  const opticalDepth = (1 / Math.max(r, 0.0001) - r) * depth
  if (opticalDepth > 20) return r
  const attenuation = Math.exp(-opticalDepth)
  const c = 1 - r * backing,
    d = (r - backing) * attenuation
  return (r * c - d) / (c - r * d)
}
// Bilinear interpolation over sRGB reflectance and viewing angle replaces
// three powers per pixel. The grid includes both the white and black limits.
const columns = 512,
  rows = 32
const bodyLight = Float32Array.from({ length: (columns + 1) * (rows + 1) }, (_, i) => {
  const v = (i % (columns + 1)) / columns
  const linear = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  return linear ** (1 + (0.2 * Math.floor(i / (columns + 1))) / rows)
})
function throughFilm(film: number, row: number, t: number) {
  const pos = Math.min(1, Math.max(0, film)) * columns
  const x = Math.min(columns - 1, Math.floor(pos)),
    f = pos - x
  const a = row + x,
    b = a + columns + 1
  const top = bodyLight[a] + (bodyLight[a + 1] - bodyLight[a]) * f
  const bottom = bodyLight[b] + (bodyLight[b + 1] - bodyLight[b]) * f
  return top + t * (bottom - top)
}
const display = Float32Array.from({ length: 4097 }, (_, i) => {
  const v = i / 4096
  return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)
})
function transfer(table: Float32Array, v: number) {
  const p = Math.min(1, Math.max(0, v)) * (table.length - 1),
    i = Math.min(table.length - 2, Math.floor(p))
  return table[i] + (p - i) * (table[i + 1] - table[i])
}
export type Renderer = { draw: () => void; dispose: () => void }
export function canvasRenderer(canvas: HTMLCanvasElement, field: Field): Renderer {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas 2D 초기화 실패')
  const image = ctx.createImageData(W, H),
    out = image.data
  const geometry = new Geometry()
  const index = (x: number, y: number) =>
    Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))
  const viewZ = 1 / Math.sqrt(1 + 0.28 ** 2),
    viewY = 0.28 * viewZ
  const lightNorm = Math.hypot(0.66, 0.64, 0.48)
  let initial = true
  return {
    dispose() {},
    draw() {
      const dirty = field.takeDamage(initial)
      initial = false
      if (!dirty) return
      const d = field.surface
      const slope = geometry.update(d, dirty)
      for (let y = dirty.top; y < dirty.bottom; y++)
        for (let x = dirty.rowStart[y]; x < dirty.rowEnd[y]; x++) {
          const k = (y * W + x) * 4,
            floorHeight = d[k]
          const grain = ((((x * 1597) ^ (y * 5171) ^ (x * y * 13)) & 15) / 15) * 2.9

          const blocker =
            0.42 * d[4 * index(x + 2, y - 1)] +
            0.32 * d[4 * index(x + 5, y - 2)] +
            0.19 * d[4 * index(x + 9, y - 4)] +
            0.07 * d[4 * index(x + 14, y - 6)]
          const ground = (238 + grain) * (blocker ? 1 - 0.23 * (1 - Math.exp(-1.6 * blocker)) : 1)
          if (Math.max(floorHeight, d[4 * index(x, y + 3)]) < 0.003) {
            out[k] = out[k + 1] = out[k + 2] = ground
            out[k + 3] = 255
            continue
          }
          let offset = Math.min(8, 0.56 * surface(Math.max(floorHeight, d[4 * index(x, y + 3)])))
          for (let pass = 0; pass < 2; pass++) {
            const dy = Math.floor(offset),
              f = offset - dy
            offset = Math.min(
              8,
              0.56 * surface(d[4 * index(x, y + dy)] * (1 - f) + d[4 * index(x, y + dy + 1)] * f),
            )
          }
          const dy = Math.floor(offset),
            f = offset - dy
          const a = index(x, y + dy),
            b = index(x, y + dy + 1)
          const ha = d[a * 4] * (1 - f),
            hb = d[b * 4] * f,
            h = ha + hb
          const sx = slope[4 * a] + f * (slope[4 * b] - slope[4 * a]),
            sy = slope[4 * a + 1] + f * (slope[4 * b + 1] - slope[4 * a + 1])
          const spread = slope[4 * a + 2] + f * (slope[4 * b + 2] - slope[4 * a + 2])
          const nz = 1 / Math.sqrt(1 + sx * sx + sy * sy)
          const nv = Math.max(0, (viewZ + sy * viewY) * nz)
          const factor = 2 * nz * nv
          const rz = Math.max(0.045, factor - viewZ)
          const env = reflectedLight(
            ((x - W * 0.5) * 0.52) / W + (sx * factor) / rz,
            ((y - H * 0.5) * 0.52) / W + (sy * factor - viewY) / rz,
            spread,
          )
          const grazing = 1 - nv
          const fresnel = 0.041 + 0.959 * grazing * grazing * grazing * grazing * grazing
          const spec = 1 - Math.exp(-fresnel * env)
          const light =
            (0.755 + 0.66 * Math.max(0, ((0.66 * sx - 0.64 * sy + 0.48) * nz) / lightNorm)) *
            (1 - fresnel)
          const depth = (7 * h) / Math.max(0.65, nz)
          const aa = slope[4 * a + 3]
          const alpha = h >= 0.235 ? 1 : ease(0.115 - aa, 0.115 + aa, h)
          const angle = (1 - nz) * rows,
            row = Math.min(rows - 1, Math.floor(angle))
          const rowIndex = row * (columns + 1),
            fraction = angle - row
          for (let c = 0; c < 3; c++) {
            const ks = (d[a * 4 + 1 + c] * ha + d[b * 4 + 1 + c] * hb) / Math.max(0.000001, h)
            const film = backedPigment(reflect(ks) / 255, ground / 255, depth)
            const body = Math.min(1, light * throughFilm(film, rowIndex, fraction))
            out[k + c] = ground * (1 - alpha) + transfer(display, body + spec * (1 - body)) * alpha
          }
          out[k + 3] = 255
        }
      ctx.putImageData(
        image,
        0,
        0,
        dirty.left,
        dirty.top,
        dirty.right - dirty.left,
        dirty.bottom - dirty.top,
      )
    },
  }
}
