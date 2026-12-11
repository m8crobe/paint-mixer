import { Field, W, H } from './field'
import { reflect } from '../color'
function ease(low: number, high: number, value: number) {
  const t = Math.min(1, Math.max(0, (value - low) / (high - low)))
  return t * t * (3 - 2 * t)
}
function surface(h: number) {
  return (0.82 * h) / (1 + 0.065 * h) + (3.5 * h) / (0.8 + h)
}
function stripLight(radius: number, facing: number, center: number, width: number, cutoff: number) {
  const ends = ease(cutoff, 0.96, facing)
  const distance = Math.abs(radius - center) / (width * (0.18 + 0.82 * ends))
  return ends * (1 - ease(0.2, 1.22, distance))
}
export type Renderer = { draw: () => void; dispose: () => void }
export function canvasRenderer(canvas: HTMLCanvasElement, field: Field): Renderer {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Canvas 2D 초기화 실패')
  const image = ctx.createImageData(W, H),
    out = image.data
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
          const shadow = ease(0.04, 1.1, height(3, -1)) * 16 + ease(0.12, 2, height(7, -2)) * 10
          if (h < 0.003) {
            for (let c = 0; c < 3; c++) out[k + c] = bg[c] - shadow
            out[k + 3] = 255
            continue
          }
          const nw = surface(height(-4, -4)),
            ne = surface(height(4, -4))
          const sw = surface(height(-4, 4)),
            se = surface(height(4, 4))
          const sx =
            (surface(height(-6, 0)) - surface(height(6, 0))) / 12 + (nw + sw - ne - se) / 16
          const sy =
            (surface(height(0, -6)) - surface(height(0, 6))) / 12 + (nw + ne - sw - se) / 16
          const radius = Math.sqrt(sx * sx + sy * sy)
          const denominator = Math.max(0.0001, radius)
          const facing = (0.66 * sx - 0.7513 * sy) / denominator
          const gloss =
            0.995 * stripLight(radius, facing, 0.21 + (0.043 * sx) / denominator, 0.143, 0.1) +
            0.75 * stripLight(radius, -facing, 0.345, 0.082, 0.39)
          const shade =
            1 +
            0.054 * Math.max(-1, Math.min(0.55, (radius * facing) / 0.24)) -
            0.135 * ease(0.08, 0.74, radius) * (0.68 - 0.32 * facing) -
            0.052 * (1 - ease(0.15, 1.45, h))
          const alpha = ease(0.025, 0.3, h)
          for (let c = 0; c < 3; c++) {
            const pigment = reflect(d[k + 1 + c])
            out[k + c] =
              (bg[c] - shadow) * (1 - alpha) + (pigment * shade * (1 - gloss) + 255 * gloss) * alpha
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
