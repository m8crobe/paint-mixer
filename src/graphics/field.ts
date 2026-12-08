import { absorb, rgb, sample, type RGB } from '../color'
export const W = 680,
  H = 404
export const VOLUME_PER_GRAM = 5000
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
const coeff = (hex: string) => rgb(hex).map(absorb) as RGB
// RGBA-like cells store height and local K/S in three bands.
export class Field {
  data = new Float32Array(W * H * 4)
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
    this.data.fill(0)
    this.invalidate(0, 0, W, H)
  }
  deposit(x: number, y: number, hex: string, grams: number) {
    this.drop(x, y, coeff(hex), grams)
  }
  private drop(x: number, y: number, color: RGB, grams: number) {
    const center = (Math.round(y) * W + Math.round(x)) * 4
    const spread = 1 + Math.min(1.5, Math.sqrt(Math.max(0, this.data[center])) * 0.1)
    const radius = (6 + 9 * Math.cbrt(grams)) * spread
    this.invalidate(x - radius * 1.4, y - radius * 1.2, x + radius * 1.4, y + radius * 1.2)
    let volume = 0
    const deposits: { k: number; h: number }[] = []
    for (
      let j = Math.max(1, Math.floor(y - radius * 1.2));
      j < Math.min(H - 1, y + radius * 1.2);
      j++
    )
      for (
        let i = Math.max(1, Math.floor(x - radius * 1.4));
        i < Math.min(W - 1, x + radius * 1.4);
        i++
      ) {
        const dy = (j - y) / radius,
          dx = (i - x) / (radius * 1.14) - 0.2 * dy * dy + 0.16 * dy,
          a = Math.atan2(dy, dx)
        const r = Math.hypot(dx, dy) * (1 + 0.08 * Math.sin(3 * a) + 0.036 * Math.cos(7 * a))
        if (r >= 1) continue
        const h =
          (1 - r * r) ** 0.62 *
          (2 + 2 * Math.cbrt(grams)) *
          (1 +
            0.12 * Math.cos(r * 20 - 2 * a) +
            0.19 * Math.exp(-((dx + 0.28) ** 2 + (dy + 0.2) ** 2) * 7))
        deposits.push({ k: (j * W + i) * 4, h })
        volume += h
      }
    for (const point of deposits) {
      const { k } = point,
        h = (point.h * grams * VOLUME_PER_GRAM) / volume
      const prev = this.data[k],
        total = prev + h
      this.data[k] = total
      for (let c = 0; c < 3; c++)
        this.data[k + 1 + c] = (this.data[k + 1 + c] * prev + color[c] * h) / total
    }
  }
  seed() {
    this.clear()
    // Three palette-knife pulls. Varying widths, lifted lips and nested veins
    // are sampled into the very same editable field used for added paint.
    const colors: RGB[] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ]
    const blend = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const px = (x / W - 0.5) * 1.88,
          py = (y / H - 0.5) * 1.62 + px * 0.48
        // Inverse local twists fold the ridges as a knife turns at the end of a pull.
        const cx = px + 0.1,
          cy = py - 0.02,
          angle = 1.85 * Math.exp(-cx * cx * 13 - cy * cy * 19)
        const u = cx * Math.cos(angle) - cy * Math.sin(angle) - 0.1
        const v = cx * Math.sin(angle) + cy * Math.cos(angle) + 0.02
        for (let layer = 0; layer < 3; layer++) {
          const center = [-0.152, 0.012, 0.14][layer],
            shift = [-0.068, 0.02, 0.069][layer]
          const a = (u - shift) / [0.545, 0.68, 0.49][layer]
          if (Math.abs(a) >= 1) continue
          const bend = 0.085 * Math.sin(a * 3.5 + layer * 0.9) - 0.025 * Math.cos(a * 7)
          const taper = (1 - a * a) ** (0.49 + 0.06 * layer)
          const width = [0.19, 0.21, 0.15][layer] * taper * (1 + 0.12 * Math.sin(7 * a + layer))
          const grain = Math.sin(x * 0.39 + y * 0.13) * Math.sin(x * 0.08 - y * 0.27)
          const n = (v - center - bend) / width
          const edge =
            Math.abs(n) +
            0.013 * Math.sin(x * 0.52 + layer) +
            0.007 * grain +
            0.026 * Math.sin(a * 19 + n * 3)
          if (edge >= 1) continue
          const fold = n + 0.16 * Math.sin(a * 4.9 + n * 2 + layer) + 0.07 * Math.sin(a * 9 + n * 5)
          const bands = Math.sin(fold * 8 + a * 3.2 + layer * 1.3)
          const wave = fold * 37 + 2.8 * Math.sin(a * 4 + fold * 2) + a * 7
          const ridge = (0.5 + 0.5 * Math.sin(wave)) ** 5,
            fine = (0.5 + 0.5 * Math.sin(wave * 3.71 + a * 6)) ** 7
          const lip = Math.exp(-((edge - 0.9) ** 2) / 0.0021)
          const thickness =
            smooth((1 - edge) * 12) *
            (0.7 + 2.1 * (1 - n * n) + ridge * 1.22 + fine * 0.31 + lip * 2.7 + 0.18 * grain)
          const base = layer === 0 ? colors[2] : layer === 1 ? colors[0] : colors[1]
          const vein = layer === 0 ? colors[0] : layer === 1 ? colors[2] : colors[0]
          let tint = blend(
            base,
            vein,
            smooth((bands + 0.38) * 0.82) * (0.88 - 0.18 * Math.sin(a * 5)),
          )
          const darkVein = smooth((Math.sin(fold * 4.8 + a * 3 + 0.8) - 0.23) * 2.2)
          tint = blend(
            tint,
            layer === 1 ? colors[1] : colors[2],
            darkVein * (layer === 1 ? 0.91 : 0.53),
          )
          const k = (y * W + x) * 4
          this.data[k] = thickness + this.data[k] * 0.45
          for (let c = 0; c < 3; c++) this.data[k + 1 + c] = tint[c]
        }
      }
    // Remnants from the same three sample pigments at the ends of the knife.
    this.drop(W * 0.278, H * 0.319, colors[0], 0.55)
    this.drop(W * 0.308, H * 0.297, colors[0], 0.07)
    this.drop(W * 0.753, H * 0.592, colors[2], 0.3)
    // Calibrate the sculpted sample to its recipe before converting its three
    // pigment fractions into absorption coefficients.
    const sums = [0, 0, 0],
      d = this.data,
      bands = sample.map((p) => coeff(p.hex))
    for (let k = 0; k < d.length; k += 4) for (let p = 0; p < 3; p++) sums[p] += d[k] * d[k + p + 1]
    const scale = sample.map((p, i) => (p.grams * VOLUME_PER_GRAM) / sums[i])
    for (let k = 0; k < d.length; k += 4) {
      if (!d[k]) continue
      const amounts = scale.map((s, p) => s * d[k] * d[k + p + 1])
      const h = amounts[0] + amounts[1] + amounts[2]
      for (let c = 0; c < 3; c++)
        d[k + c + 1] = amounts.reduce((v, a, p) => v + a * bands[p][c], 0) / h
      d[k] = h
    }
  }
  stroke(x: number, y: number, dx: number, dy: number, fold = false) {
    const length = Math.hypot(dx, dy)
    if (length < 0.01) return
    const steps = Math.ceil(length / 7)
    for (let i = 1; i <= steps; i++)
      this.pull(x - dx + (dx * i) / steps, y - dy + (dy * i) / steps, dx / steps, dy / steps, fold)
  }
  private pull(x: number, y: number, dx: number, dy: number, fold: boolean) {
    const radius = 29,
      len = Math.hypot(dx, dy),
      data = this.data,
      acc = this.scratch
    const x0 = Math.max(0, Math.floor(x - radius - 13)),
      x1 = Math.min(W - 1, Math.ceil(x + radius + 13))
    const y0 = Math.max(0, Math.floor(y - radius - 13)),
      y1 = Math.min(H - 1, Math.ceil(y + radius + 13))
    this.invalidate(x0, y0, x1 + 1, y1 + 1)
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
          ry = j - y,
          r = Math.hypot(rx, ry) / radius
        if (r >= 1) {
          add(k, k, h)
          continue
        }
        const force = smooth(1 - r)
        const shear = fold ? Math.sin(((rx * dy - ry * dx) / len) * 0.19) * force * 0.43 : 0
        const tx = Math.max(0, Math.min(W - 1, i + dx * force - dy * shear)),
          ty = Math.max(0, Math.min(H - 1, j + dy * force + dx * shear))
        const ix = Math.floor(tx),
          iy = Math.floor(ty),
          fx = tx - ix,
          fy = ty - iy
        const nextX = Math.min(W - 1, ix + 1),
          nextY = Math.min(H - 1, iy + 1)
        const mobile = h * (fold ? 0.72 : 0.65)
        add(k, k, h - mobile)
        add((iy * W + ix) * 4, k, mobile * (1 - fx) * (1 - fy))
        add((iy * W + nextX) * 4, k, mobile * fx * (1 - fy))
        add((nextY * W + ix) * 4, k, mobile * (1 - fx) * fy)
        add((nextY * W + nextX) * 4, k, mobile * fx * fy)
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
