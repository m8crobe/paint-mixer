import { Field, W, H } from './field'
import { reflect } from '../color'
function ease(low: number, high: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}
function surface(h: number) {
  return 0.78 * h + (1.55 * h) / (0.58 + h)
}
export type Renderer = { draw: () => void; dispose: () => void }
export function canvasRenderer(canvas: HTMLCanvasElement, field: Field): Renderer {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas 2D 초기화 실패')
  const image = ctx.createImageData(W, H),
    out = image.data
  const lookup = Float32Array.from({ length: 16385 }, (_, i) => reflect(i / 64))
  let initial = true
  return {
    dispose() {},
    draw() {
      const dirty = field.takeDamage(initial)
      initial = false
      if (!dirty) return
      const d = field.data
      for (let y = dirty.top; y < dirty.bottom; y++)
        for (let x = dirty.left; x < dirty.right; x++) {
          const k = (y * W + x) * 4,
            h = d[k]
          const grain = ((((x * 1597) ^ (y * 5171) ^ (x * y * 13)) & 15) / 15) * 2.9
          const bg = [238 + grain, 235 + grain, 226 + grain]
          const height = (dx: number, dy: number) =>
            d[(Math.min(H - 1, Math.max(0, y + dy)) * W + Math.min(W - 1, Math.max(0, x + dx))) * 4]
          const shadow =
            ease(0.035, 0.9, height(3, -1)) * 30 + ease(0.035, 1.9, height(10, -3)) * 22
          if (h < 0.003) {
            for (let c = 0; c < 3; c++) out[k + c] = bg[c] - shadow
            out[k + 3] = 255
            continue
          }
          const nx = (surface(height(-2, 0)) - surface(height(2, 0))) * 0.475,
            ny = (surface(height(0, -2)) - surface(height(0, 2))) * 0.475
          const nz = 1 / Math.sqrt(nx * nx + ny * ny + 1)
          const rx = 2 * nx * nz * nz,
            ry = 2 * ny * nz * nz
          const px = Math.abs(rx - 0.49 + 0.2 * ry) / 0.14,
            py = Math.abs(ry + 0.22) / 0.29
          const key = Math.sqrt(Math.max(px, py) ** 2 + (0.42 * Math.min(px, py)) ** 2)
          const fill = Math.max(Math.abs(rx + 0.19) / 0.29, Math.abs(ry + 0.4) / 0.061)
          const keyLight = 1 - ease(0.7, 1.21, key),
            fillLight = 1 - ease(0.52, 1.4, fill)
          const bounce = 0.11 * Math.exp(-(((rx - 0.22) / 0.24) ** 2 + ((ry + 0.18) / 0.37) ** 2))
          const gloss =
            (0.88 * keyLight + 0.45 * fillLight + bounce * (1 - keyLight) * (1 - fillLight)) *
            ease(0, 0.45, 2 * nz * nz - 1)
          const shade =
            (0.77 + 0.3 * (0.66 * nx - 0.32 * ny + 0.69) * nz) *
            (1 - 0.032 * ease(0.4, 5, h)) *
            (0.89 + 0.11 * ease(0.14, 1.65, h))
          const alpha = ease(0.03, 0.24, h) * (0.94 + 0.06 * ease(0.15, 1, h))
          for (let c = 0; c < 3; c++) {
            const ks = d[k + 1 + c],
              v = ks < 256 ? lookup[Math.round(ks * 64)] : reflect(ks)
            out[k + c] =
              (bg[c] - shadow) * (1 - alpha) + (v * shade * (1 - gloss) + 252 * gloss) * alpha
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
