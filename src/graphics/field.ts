import { absorb, rgb, sample, type RGB } from '../color'
export const W = 680,
  H = 404
export const VOLUME_PER_GRAM = 5000
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
// Interpolate a small, seeded lattice over one dab. It perturbs the
// perimeter and a single lifted fold without stamping a repeating texture.
function grainPatch(seed: number) {
  const knots = new Float32Array(81)
  let bits = seed | 0
  for (let i = 0; i < knots.length; i++) {
    bits = (Math.imul(bits, 1664525) + 1013904223) | 0
    knots[i] = (bits >>> 0) / 2147483648 - 1
  }
  return (x: number, y: number) => {
    const px = Math.max(0, Math.min(7.99, x + 4)),
      py = Math.max(0, Math.min(7.99, y + 4))
    const ix = Math.floor(px),
      iy = Math.floor(py),
      k = iy * 9 + ix
    const fx = smooth(px - ix),
      fy = smooth(py - iy)
    const upper = knots[k] * (1 - fx) + knots[k + 1] * fx
    const lower = knots[k + 9] * (1 - fx) + knots[k + 10] * fx
    return upper * (1 - fy) + lower * fy
  }
}
const coeff = (hex: string) => rgb(hex).map(absorb) as RGB
// RGBA-like cells store height and local K/S in three bands.
export class Field {
  data = new Float32Array(W * H * 4)
  private dropCount = 0
  private scratch = new Float32Array(this.data.length)
  private dirty: { left: number; top: number; right: number; bottom: number } | null = null
  private invalidate(left: number, top: number, right: number, bottom: number) {
    const old = this.dirty
    this.dirty = {
      left: Math.max(0, Math.min(old?.left ?? W, Math.floor(left) - 2)),
      top: Math.max(0, Math.min(old?.top ?? H, Math.floor(top) - 2)),
      right: Math.min(W, Math.max(old?.right ?? 0, Math.ceil(right) + 9)),
      bottom: Math.min(H, Math.max(old?.bottom ?? 0, Math.ceil(bottom) + 9)),
    }
  }
  takeDamage(full: boolean) {
    const rect = full ? { left: 0, top: 0, right: W, bottom: H } : this.dirty
    this.dirty = null
    return rect
  }
  clear() {
    this.dropCount = 0
    this.data.fill(0)
    this.invalidate(0, 0, W, H)
  }
  deposit(x: number, y: number, hex: string, grams: number) {
    const color = coeff(hex)
    const center = (Math.round(y) * W + Math.round(x)) * 4
    const spread = 1 + Math.min(0.8, Math.sqrt(this.data[center]) * 0.085)
    const radius = (3 + 22 * Math.cbrt(grams)) * spread
    // A reproducible orientation per pour. No spatially repeating relief.
    const variation = this.dropCount++ * 2.39996 + x * 0.017 + y * 0.011
    const cos = Math.cos(variation),
      sin = Math.sin(variation)
    const skew = 0.13 + 0.17 * sin,
      bulge = 0.13 * cos
    const shape = grainPatch(Math.round(variation * 14577))
    const reach = Math.ceil(radius * 1.7)
    const left = Math.max(0, Math.floor(x - reach)),
      right = Math.min(W - 1, Math.ceil(x + reach))
    const top = Math.max(0, Math.floor(y - reach)),
      bottom = Math.min(H - 1, Math.ceil(y + reach))
    this.invalidate(left, top, right + 1, bottom + 1)
    let volume = 0
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const rx = (i - x) / radius,
          ry = (j - y) / radius
        const u = (rx * cos + ry * sin) / 1.25,
          v = (-rx * sin + ry * cos) / 0.83
        // The pour settles off centre. Its narrowing end bends as the tip lifts.
        const irregular = shape(2.2 * u, 2.2 * v)
        const cross = v - skew * (u * u - 0.27) + 0.1 * u + 0.15 * irregular
        const width = 1 - 0.3 * u + bulge * (1 - u * u)
        const edge = 1 - u * u - (cross / width) ** 2 + 0.18 * irregular
        const k = (j * W + i) * 4
        let height = 0
        if (edge > 0) {
          const crest = cross + 0.12 - 0.86 * (u + 0.24) ** 2 + 0.13 * irregular
          const shoulder = Math.exp(-3.2 * (u + 0.2) ** 2 - 3.8 * (cross - 0.12) ** 2)
          const foldWidth = crest < 0 ? 34 : 6
          const fold = Math.exp(-foldWidth * crest * crest - 1.8 * (u - 0.12) ** 2)
          height =
            edge ** 0.58 * (0.55 + 0.45 * shoulder + 0.89 * fold - 0.17 * u + 0.09 * irregular)
        }
        this.scratch[k] = height
        volume += height
      }
    const scale = (grams * VOLUME_PER_GRAM) / volume
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const k = (j * W + i) * 4,
          added = this.scratch[k] * scale
        if (added === 0) continue
        const previous = this.data[k],
          total = previous + added
        for (let c = 0; c < 3; c++)
          this.data[k + c + 1] = (this.data[k + c + 1] * previous + color[c] * added) / total
        this.data[k] = total
      }
  }
  seed() {
    this.clear()
    const positions = [
      [0.385, 0.54],
      [0.545, 0.52],
      [0.482, 0.34],
    ]
    sample.forEach(({ hex, grams }, i) =>
      this.deposit(W * positions[i][0], H * positions[i][1], hex, grams),
    )
  }
  stroke(x: number, y: number, dx: number, dy: number, fold = false) {
    const length = Math.hypot(dx, dy)
    if (length < 0.01) return
    const steps = Math.ceil(length / 2.75)
    for (let i = 1; i <= steps; i++)
      this.pull(x - dx + (dx * i) / steps, y - dy + (dy * i) / steps, dx / steps, dy / steps, fold)
  }
  private pull(x: number, y: number, dx: number, dy: number, fold: boolean) {
    const radius = 45,
      len = Math.hypot(dx, dy),
      data = this.data,
      acc = this.scratch
    const x0 = Math.max(0, Math.floor(x - radius - 13)),
      x1 = Math.min(W - 1, Math.ceil(x + radius + 13))
    const y0 = Math.max(0, Math.floor(y - radius - 13)),
      y1 = Math.min(H - 1, Math.ceil(y + radius + 13))
    this.invalidate(x0, y0, x1 + 1, y1 + 1)
    const forwardX = dx / len,
      forwardY = dy / len
    // Accumulate mass times absorption. At the boundary a parcel stays in the
    // outermost cell, so a knife stroke cannot create or discard pigment.
    for (let j = y0; j <= y1; j++) acc.fill(0, (j * W + x0) * 4, (j * W + x1 + 1) * 4)
    const add = (to: number, from: number, h: number) => {
      acc[to] += h
      for (let c = 1; c <= 3; c++) acc[to + c] += h * data[from + c]
    }
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const k = (j * W + i) * 4,
          h = data[k]
        if (h === 0) continue
        const rx = i - x,
          ry = j - y
        const along = (rx * forwardX + ry * forwardY) / 23
        const across = (-rx * forwardY + ry * forwardX) / radius
        const contact = 1 - smooth((Math.hypot(across, along) - 0.42) / 0.58)
        if (contact === 0) {
          add(k, k, h)
          continue
        }
        // A flat blade leaves a thin bed. Thick paint escapes toward the
        // sides and collects at the leading edge as contact pressure drops.
        const pressure = (contact * h) / (h + 1.4)
        const push = len * pressure * 1.07
        const lateral =
          len * pressure * (across * 0.89 + (fold ? 0.24 * (1 - across * across) * (1 - along) : 0))
        const tx = Math.max(0, Math.min(W - 1, i + forwardX * push - forwardY * lateral))
        const ty = Math.max(0, Math.min(H - 1, j + forwardY * push + forwardX * lateral))
        const ix = Math.floor(tx),
          iy = Math.floor(ty),
          fx = tx - ix,
          fy = ty - iy
        const nextX = Math.min(W - 1, ix + 1),
          nextY = Math.min(H - 1, iy + 1)
        const mobile = Math.max(0, h - 0.16) * 0.86
        add(k, k, h - mobile)
        add((iy * W + ix) * 4, k, mobile * (1 - fx) * (1 - fy))
        add((iy * W + nextX) * 4, k, mobile * fx * (1 - fy))
        add((nextY * W + ix) * 4, k, mobile * (1 - fx) * fy)
        add((nextY * W + nextX) * 4, k, mobile * fx * fy)
      }
    // Slump steep banks while the blade is moving. Exchange a parcel
    // including its three absorption masses, always downhill and in bounds.
    const level = (a: number, b: number) => {
      const excess = Math.abs(acc[a] - acc[b]) - 0.4
      if (excess <= 0) return
      const high = acc[a] > acc[b] ? a : b,
        low = high === a ? b : a
      const volume = excess * 0.36 * Math.min(1, len / 3)
      const fraction = volume / acc[high]
      acc[high] -= volume
      acc[low] += volume
      for (let c = 1; c <= 3; c++) {
        const transported = acc[high + c] * fraction
        acc[high + c] -= transported
        acc[low + c] += transported
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let j = y0 + 1; j < y1; j++)
        for (let i = x0 + 1; i < x1; i++) {
          const rx = i - x,
            ry = j - y
          if (
            ((rx * forwardX + ry * forwardY) / 32) ** 2 +
              ((-rx * forwardY + ry * forwardX) / 52) ** 2 >
            1
          )
            continue
          const k = (j * W + i) * 4,
            direction = pass % 2 === 0 ? 1 : -1
          level(k, k + direction * 4)
          level(k, k + direction * W * 4)
        }
    }
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const k = (j * W + i) * 4,
          h = acc[k]
        data[k] = h
        for (let c = 1; c <= 3; c++) data[k + c] = h > 0 ? acc[k + c] / h : 0
      }
  }
}
