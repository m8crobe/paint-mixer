import { Field, W, H } from './field'
import { reflect } from '../color'
import { reflectedLight } from './studio'
function ease(low: number, high: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}
function surface(h: number) {
  return (1.45 * h) / (1 + 0.035 * h) + (2.25 * h) / (0.27 + h)
}
function backedPigment(r: number, backing: number, depth: number) {
  if (r > 0.9999) return 1 - (1 - backing) / (1 + depth * (1 - backing))
  const attenuation = Math.exp(-(1 / Math.max(r, 0.0001) - r) * depth)
  const c = 1 - r * backing,
    d = (r - backing) * attenuation
  return (r * c - d) / (c - r * d)
}
// Interpolate the sRGB transfer functions in the fallback pixel loop.
const linear = Float32Array.from({ length: 1025 }, (_, i) => {
  const v = i / 1024
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
})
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
  const optical = new Float32Array(W * H)
  const slopeX = new Float32Array(W * H),
    slopeY = new Float32Array(W * H)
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
      // The field damage includes the normal, projected view and shadow halos.
      // Cache slopes once so neighbouring output pixels can interpolate them.
      for (let y = dirty.top; y < dirty.bottom; y++) {
        for (let x = dirty.left; x < dirty.right; x++) {
          const i = y * W + x
          optical[i] = surface(d[i * 4])
        }
      }
      for (let y = dirty.top; y < dirty.bottom; y++) {
        const up = Math.max(0, y - 4) * W,
          down = Math.min(H - 1, y + 4) * W
        const farUp = Math.max(0, y - 6) * W,
          farDown = Math.min(H - 1, y + 6) * W
        const row = y * W
        for (let x = dirty.left; x < dirty.right; x++) {
          const left = Math.max(0, x - 4),
            right = Math.min(W - 1, x + 4)
          const nw = optical[up + left],
            ne = optical[up + right]
          const sw = optical[down + left],
            se = optical[down + right]
          slopeX[row + x] =
            (optical[row + Math.max(0, x - 6)] - optical[row + Math.min(W - 1, x + 6)]) / 12 +
            (nw + sw - ne - se) / 16
          slopeY[row + x] =
            (optical[farUp + x] - optical[farDown + x]) / 12 + (nw + ne - sw - se) / 16
        }
      }
      for (let y = dirty.top; y < dirty.bottom; y++)
        for (let x = dirty.left; x < dirty.right; x++) {
          const k = (y * W + x) * 4,
            floorHeight = d[k]
          const grain = ((((x * 1597) ^ (y * 5171) ^ (x * y * 13)) & 15) / 15) * 2.9
          const bg = [238 + grain, 235 + grain, 226 + grain]
          const height = (dx: number, dy: number) =>
            d[(Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))) * 4]
          const blocker =
            0.42 * height(2, -1) +
            0.32 * height(5, -2) +
            0.19 * height(9, -4) +
            0.07 * height(14, -6)
          const groundLight = 1 - 0.23 * (1 - Math.exp(-1.6 * blocker))
          if (Math.max(floorHeight, height(0, 3)) < 0.003) {
            for (let c = 0; c < 3; c++) out[k + c] = bg[c] * groundLight
            out[k + 3] = 255
            continue
          }
          let offset = Math.min(8, 0.56 * surface(Math.max(floorHeight, height(0, 3))))
          for (let pass = 0; pass < 2; pass++) {
            const dy = Math.floor(offset),
              f = offset - dy
            offset = Math.min(8, 0.56 * surface(height(0, dy) * (1 - f) + height(0, dy + 1) * f))
          }
          const dy = Math.floor(offset),
            f = offset - dy
          const a = index(x, y + dy),
            b = index(x, y + dy + 1)
          const ha = d[a * 4] * (1 - f),
            hb = d[b * 4] * f,
            h = ha + hb
          const sx = slopeX[a] + f * (slopeX[b] - slopeX[a]),
            sy = slopeY[a] + f * (slopeY[b] - slopeY[a])
          const nz = 1 / Math.sqrt(1 + sx * sx + sy * sy)
          const nv = Math.max(0, (viewZ + sy * viewY) * nz)
          const factor = 2 * nz * nv
          const rz = Math.max(0.045, factor - viewZ)
          const env = reflectedLight(
            ((x - W * 0.5) * 0.52) / W + (sx * factor) / rz,
            ((y - H * 0.5) * 0.52) / W + (sy * factor - viewY) / rz,
          )
          const fresnel = 0.041 + 0.959 * (1 - nv) ** 5
          const spec = 1 - Math.exp(-fresnel * env)
          const light =
            (0.755 + 0.66 * Math.max(0, ((0.66 * sx - 0.64 * sy + 0.48) * nz) / lightNorm)) *
            (1 - fresnel)
          const depth = (7 * h) / Math.max(0.65, nz)
          const dh =
            0.5 * Math.hypot(height(1, dy) - height(-1, dy), height(0, dy + 1) - height(0, dy - 1))
          const aa = Math.max(0.008, Math.min(0.12, 0.72 * dh))
          const alpha = ease(0.115 - aa, 0.115 + aa, h)
          for (let c = 0; c < 3; c++) {
            const ground = bg[c] * groundLight
            const ks = (d[a * 4 + 1 + c] * ha + d[b * 4 + 1 + c] * hb) / Math.max(0.000001, h)
            const film = backedPigment(reflect(ks) / 255, ground / 255, depth)
            const body = Math.min(1, light * transfer(linear, film) ** (1 + 0.2 * (1 - nz)))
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
