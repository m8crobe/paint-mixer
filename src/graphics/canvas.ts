import { Field, W, H } from './field'
import { reflect } from '../color'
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
          const shadow = Math.min(1, height(-1, -2) / 5) * 6 + Math.min(1, height(-2, -4) / 8) * 5
          if (h < 0.003) {
            for (let c = 0; c < 3; c++) out[k + c] = bg[c] - shadow
            out[k + 3] = 255
            continue
          }
          const gx = (height(2, 0) - height(-2, 0)) * 0.4,
            gy = (height(0, 2) - height(0, -2)) * 0.4
          const invLength = 1 / Math.sqrt(1 + gx * gx + gy * gy)
          const diffuse = Math.max(0, (0.5 * gx + 0.6 * gy + 0.63) * invLength)
          const shade = 0.59 + 0.49 * diffuse
          const sheen = Math.max(0, (0.28 * gx + 0.33 * gy + 0.9) * invLength) ** 10
          const spec = sheen * (7 + 15 * Math.min(1, h / 4))
          const alpha = 1 - Math.exp(-1.85 * h)
          for (let c = 0; c < 3; c++) {
            const ks = d[k + 1 + c],
              v = ks < 256 ? lookup[Math.round(ks * 64)] : reflect(ks)
            out[k + c] = (bg[c] - shadow) * (1 - alpha) + (v * shade + spec + grain * 0.22) * alpha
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
