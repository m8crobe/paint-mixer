import { absorb, rgb, sample, type RGB } from '../color'
import { FilmFlow } from './flow'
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
  private flow = new FilmFlow(W, H)
  get moving() {
    return this.flow.moving
  }
  advance() {
    const box = this.flow.step(this.data)
    if (box) this.invalidate(box.left, box.top, box.right, box.bottom)
  }
  private scratch = new Float32Array(this.data.length)
  private dirty: { left: number; top: number; right: number; bottom: number } | null = null
  private invalidate(left: number, top: number, right: number, bottom: number) {
    const old = this.dirty
    this.dirty = {
      left: Math.max(0, Math.min(old?.left ?? W, Math.floor(left) - 16)),
      top: Math.max(0, Math.min(old?.top ?? H, Math.floor(top) - 17)),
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
    this.flow.reset()
    this.data.fill(0)
    this.invalidate(0, 0, W, H)
  }
  deposit(x: number, y: number, hex: string, grams: number) {
    const color = coeff(hex)
    const center = (Math.round(y) * W + Math.round(x)) * 4
    const sourceDepth = this.data[center]
    const wetness = Math.min(1.9, Math.sqrt(sourceDepth) * 0.54)
    // Small isolated beads resist spreading; a wet substrate still lets them run.
    const beadScale = Math.min(1, (grams / 0.3) ** 0.2)
    const dryRadius = (4 + 30 * Math.cbrt(grams)) * beadScale
    const radius = dryRadius + wetness * Math.min(0.46 * dryRadius, 26 + 4 * Math.cbrt(grams))
    // Keep a few broad asymmetries in the footprint. The interior is a
    // continuous shallow dome with a rounded contact line.
    const angle = x * 0.027 + y * 0.016
    const cos = Math.cos(angle),
      sin = Math.sin(angle)
    const chargeDepth = (grams * VOLUME_PER_GRAM) / (Math.PI * radius * radius * 0.66)
    const impulse = chargeDepth / (chargeDepth + sourceDepth)
    this.flow.impact(x, y, radius * (1 + 0.48 * wetness), impulse)
    const wetFraction = Math.min(0.85, wetness)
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
        const u = (rx * cos + ry * sin) / 1.12
        const v = (-rx * sin + ry * cos) / 0.97
        const bend = 0.145 * (u * u - 0.25) + 0.07 * u
        const cross = (v - bend) / (1 - 0.14 * u + 0.07 * cos * (1 - u * u))
        const edge = 1 - u * u - cross * cross
        const k = (j * W + i) * 4
        const height =
          edge > 0
            ? ((1 - wetFraction) * Math.sqrt(edge) + wetFraction * edge * edge) *
              (0.77 + 0.23 * edge - 0.09 * u + 0.065 * v)
            : 0
        // A neighbouring bank diverts part of the inflow into lower cells.
        // Normalize after this step so changing the route keeps the full dose.
        const bank = Math.max(0, this.data[k] - sourceDepth) / (0.35 + 0.12 * chargeDepth)
        const fill = height / (1 + bank * bank)
        this.scratch[k] = fill
        volume += fill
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
      { pool: [0.377, 0.368], finish: [0.343, 0.345], bead: [0.483, 0.164], beadGrams: 0.025 },
      { pool: [0.613, 0.345], finish: [0.64, 0.324], bead: [0.524, 0.15], beadGrams: 0.024 },
      { pool: [0.5, 0.596], finish: [0.534, 0.619], bead: [0.502, 0.217], beadGrams: 0.014 },
    ]
    sample.forEach(({ hex, grams }, i) => {
      const { pool, finish, bead, beadGrams } = positions[i]
      const bulk = grams - beadGrams
      this.deposit(pool[0] * W, pool[1] * H, hex, bulk * 0.86)
      this.deposit(finish[0] * W, finish[1] * H, hex, bulk * 0.14)
      this.deposit(bead[0] * W, bead[1] * H, hex, beadGrams)
    })
  }
  stroke(x: number, y: number, dx: number, dy: number, fold = false) {
    const length = Math.hypot(dx, dy)
    if (length < 0.01) return
    this.flow.wake(
      Math.min(x, x - dx) - 50,
      Math.min(y, y - dy) - 50,
      Math.max(x, x - dx) + 50,
      Math.max(y, y - dy) + 50,
    )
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
        const pressure = (contact * h) / (h + 0.85)
        // A slightly tilted blade has a leading corner. The incoming sheet
        // wraps around that corner before slipping back into the trail.
        const corner = fold
          ? Math.max(0, 1 - ((across - 0.36) / 0.82) ** 2 - ((along - 0.22) / 1.04) ** 2)
          : 0
        const push = len * pressure * (1.12 + corner * (0.42 - across))
        const lateral = len * pressure * (across * 1.03 + corner * (0.42 + along))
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
