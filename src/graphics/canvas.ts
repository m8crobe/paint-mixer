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
          const behind = y > 3 && x > 2 ? d[k - W * 12 - 8] : 0
          if (h < 0.035) {
            for (let c = 0; c < 3; c++) out[k + c] = bg[c] - Math.min(24, behind * 5)
            out[k + 3] = 255
            continue
          }
          const gx = (d[k + 4] || 0) - (d[k - 4] || 0),
            gy = (d[k + W * 4] || 0) - (d[k - W * 4] || 0)
          const slope = (gx * 0.48 + gy * 0.86) / Math.sqrt(1 + gx * gx + gy * gy)
          const shade = 0.96 + 0.31 * slope,
            spec = Math.max(0, slope) ** 4 * 80
          for (let c = 0; c < 3; c++) {
            const ks = d[k + 1 + c],
              v = ks < 256 ? lookup[Math.round(ks * 64)] : reflect(ks)
            const alpha = Math.min(1, h * 3)
            out[k + c] = bg[c] * (1 - alpha) + (v * shade + spec + grain * 0.55) * alpha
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
