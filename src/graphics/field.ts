import { absorb, reflect, hexOf, rgb, sample, type RGB } from '../color'
import { FilmFlow, type Region } from './flow'
export const W = 680,
  H = 404
export const VOLUME_PER_GRAM = 5000
// The row buffers belong to the field and are reused on the next draw.
export type Damage = Region & { rowStart: Int32Array; rowEnd: Int32Array }
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const smooth = (x: number) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
const coeff = (hex: string) => rgb(hex).map(absorb) as RGB
// Each stratum stores thickness followed by the mass fraction of each source pigment.
export class Field {
  private colors: string[] = []
  private bands: RGB[] = []
  private stride = 1
  private film = new Float32Array(W * H)
  private bed = new Float32Array(W * H)
  private scratch = new Float32Array(W * H)
  private phase = new Int32Array(W * H)
  readonly surface = new Float32Array(W * H * 4)
  private bulk?: Float32Array
  private stale = true
  private flow = new FilmFlow(W, H)
  private blend: { target: number[]; tick: number; box: Region } | null = null
  private pigment(hex: string) {
    const found = this.colors.indexOf(hex)
    if (found >= 0) return found + 1
    const stride = this.stride + 1
    const grow = (old: Float32Array) => {
      const next = new Float32Array(W * H * stride)
      for (let i = 0; i < W * H; i++) {
        if (!old[i * this.stride]) continue
        for (let c = 0; c < this.stride; c++) next[i * stride + c] = old[i * this.stride + c]
      }
      return next
    }
    this.film = grow(this.film)
    this.bed = grow(this.bed)
    this.scratch = new Float32Array(this.film.length)
    this.stride = stride
    this.colors.push(hex)
    this.bands.push(coeff(hex))
    return stride - 1
  }
  private raster(index: number, bulk: boolean, dest: Float32Array, out = index * 4) {
    const k = index * this.stride,
      h = this.film[k],
      base = this.bed[k],
      total = h + base
    dest[out] = total
    dest[out + 1] = dest[out + 2] = dest[out + 3] = 0
    if (!total) return
    if (!bulk && h > 0.00001 && this.phase[index] > 0) {
      const pure = this.bands[this.phase[index] - 1]
      dest[out + 1] = pure[0]
      dest[out + 2] = pure[1]
      dest[out + 3] = pure[2]
      return
    }
    for (let c = 1; c < this.stride; c++) {
      const fraction = bulk
        ? (this.film[k + c] * h + this.bed[k + c] * base) / total
        : h > 0.00001
          ? this.film[k + c]
          : this.bed[k + c]
      if (!fraction) continue
      for (let b = 0; b < 3; b++) dest[out + 1 + b] += fraction * this.bands[c - 1][b]
    }
  }
  get data() {
    // The diagnostic bulk view isn't needed by the interactive renderers.
    this.bulk ??= new Float32Array(W * H * 4)
    if (this.stale) {
      for (let i = 0; i < W * H; i++) this.raster(i, true, this.bulk)
      this.stale = false
    }
    return this.bulk
  }
  sampleAt(x: number, y: number) {
    // Resolve the same short oblique ray as the wet-coat shader.
    const ix = Math.min(W - 1, Math.max(0, Math.round(x))),
      iy = Math.min(H - 1, Math.max(0, Math.round(y)))
    const index = (dy: number) => Math.min(H - 1, iy + dy) * W + ix
    const depth = (dy: number) => {
      const k = index(dy) * this.stride
      return this.film[k] + this.bed[k]
    }
    const offset = (h: number) =>
      Math.min(8, 0.56 * ((1.45 * h) / (1 + 0.035 * h) + (2.25 * h) / (0.27 + h)))
    let d = offset(Math.max(depth(0), depth(3)))
    for (let i = 0; i < 2; i++) {
      const n = Math.floor(d)
      d = offset(depth(n) * (1 - (d - n)) + depth(n + 1) * (d - n))
    }
    const n = Math.floor(d),
      f = d - n,
      a = index(n),
      b = index(n + 1),
      ha = depth(n) * (1 - f),
      hb = depth(n + 1) * f
    if (ha + hb < 0.115) return null
    // Sampling between animation frames must not change the last rendered surface.
    const pair = new Float32Array(8)
    this.raster(a, false, pair, 0)
    this.raster(b, false, pair, 4)
    return hexOf(
      [1, 2, 3].map((c) => reflect((ha * pair[c] + hb * pair[4 + c]) / (ha + hb))) as RGB,
    )
  }
  pigmentMasses() {
    const sums = this.colors.map(() => 0)
    for (let k = 0; k < this.film.length; k += this.stride) {
      if (!this.film[k] && !this.bed[k]) continue
      for (let c = 1; c < this.stride; c++)
        sums[c - 1] +=
          (this.film[k] * this.film[k + c] + this.bed[k] * this.bed[k + c]) / VOLUME_PER_GRAM
    }
    return sums.map((grams, i) => ({ hex: this.colors[i], grams }))
  }
  private lift(k: number, portion: number) {
    const amount = this.bed[k] * portion
    if (!amount) return
    const total = this.film[k] + amount
    for (let c = 1; c < this.stride; c++)
      this.film[k + c] += ((this.bed[k + c] - this.film[k + c]) * amount) / total
    this.film[k] = total
    this.bed[k] -= amount
  }
  mixAll() {
    const masses = this.pigmentMasses(),
      total = masses.reduce((s, p) => s + p.grams, 0)
    if (!total) return
    const box = { left: W, top: H, right: 0, bottom: 0 }
    for (let i = 0; i < W * H; i++) {
      const k = i * this.stride
      if (!this.film[k] && !this.bed[k]) continue
      const x = i % W,
        y = Math.floor(i / W)
      box.left = Math.min(box.left, x)
      box.right = Math.max(box.right, x + 1)
      box.top = Math.min(box.top, y)
      box.bottom = Math.max(box.bottom, y + 1)
    }
    // Allow space for the knife and trailing flow to enlarge the wet footprint.
    box.left = Math.max(0, box.left - 64)
    box.right = Math.min(W, box.right + 64)
    box.top = Math.max(0, box.top - 64)
    box.bottom = Math.min(H, box.bottom + 64)
    this.blend = { target: masses.map((p) => p.grams / total), tick: 0, box }
  }
  get moving() {
    return this.flow.moving || !!this.blend
  }
  advance() {
    const blend = this.blend
    if (blend) {
      const { box } = blend,
        angle = blend.tick * 0.35
      const rx = Math.max(8, (box.right - box.left - 100) * 0.42)
      const ry = Math.max(6, (box.bottom - box.top - 100) * 0.3)
      this.pull(
        (box.left + box.right) / 2 + rx * Math.cos(angle),
        (box.top + box.bottom) / 2 + ry * Math.sin(2 * angle),
        -2.5 * Math.sin(angle),
        2.5 * Math.cos(2 * angle),
        true,
      )
      // Circulating equal fractions of every cell preserves the integrated
      // mass of each pigment, even between disconnected pools. Gradually
      // entrain the bed so the first animation frame retains the overpaint.
      const fraction = 1 / (22 - blend.tick++)
      for (let y = box.top; y < box.bottom; y++)
        for (let x = box.left; x < box.right; x++) {
          const i = y * W + x,
            k = i * this.stride
          if (!this.film[k] && !this.bed[k]) continue
          this.lift(k, fraction)
          this.phase[i] = -1
          for (let c = 1; c < this.stride; c++) {
            this.film[k + c] += (blend.target[c - 1] - this.film[k + c]) * fraction
            if (this.bed[k]) this.bed[k + c] += (blend.target[c - 1] - this.bed[k + c]) * fraction
          }
        }
      if (blend.tick === 22) this.blend = null
      this.invalidate(box.left, box.top, box.right, box.bottom)
    }
    const box = this.flow.step(this.film, this.stride, this.bed, this.phase)
    if (box) this.invalidate(box.left, box.top, box.right, box.bottom)
  }
  private dirty: Region | null = null
  private invalidate(left: number, top: number, right: number, bottom: number) {
    this.stale = true
    const old = this.dirty
    this.dirty = {
      left: Math.max(0, Math.min(old?.left ?? W, Math.floor(left))),
      top: Math.max(0, Math.min(old?.top ?? H, Math.floor(top))),
      right: Math.min(W, Math.max(old?.right ?? 0, Math.ceil(right))),
      bottom: Math.min(H, Math.max(old?.bottom ?? 0, Math.ceil(bottom))),
    }
  }
  private rowStart = new Int32Array(H)
  private rowEnd = new Int32Array(H)
  takeDamage(full: boolean): Damage | null {
    const box = full ? { left: 0, top: 0, right: W, bottom: H } : this.dirty
    this.dirty = null
    if (!box) return null
    const d = this.surface
    // The flow solver wakes a broad region. Only shade rows containing changes,
    // expanded for the reflected normals, oblique view and short cast shadow.
    const left = this.rowStart.fill(W),
      right = this.rowEnd.fill(0)
    const rect = { left: W, top: H, right: 0, bottom: 0 }
    for (let y = box.top; y < box.bottom; y++) {
      let lo = W,
        hi = -1
      for (let x = box.left; x < box.right; x++) {
        const i = y * W + x,
          k = i * 4
        const h = d[k],
          r = d[k + 1],
          g = d[k + 2],
          b = d[k + 3]
        if (!h && !this.film[i * this.stride] && !this.bed[i * this.stride]) continue
        this.raster(i, false, d)
        if (h === d[k] && r === d[k + 1] && g === d[k + 2] && b === d[k + 3]) continue
        if (x < lo) lo = x
        hi = x
      }
      if (full || hi < lo) continue
      const x0 = Math.max(0, lo - 16),
        x1 = Math.min(W, hi + 10)
      const y0 = Math.max(0, y - 17),
        y1 = Math.min(H, y + 10)
      rect.left = Math.min(rect.left, x0)
      rect.right = Math.max(rect.right, x1)
      rect.top = Math.min(rect.top, y0)
      rect.bottom = y1
      for (let j = y0; j < y1; j++) {
        left[j] = Math.min(left[j], x0)
        right[j] = Math.max(right[j], x1)
      }
    }
    if (full) return { ...box, rowStart: left.fill(0), rowEnd: right.fill(W) }
    return rect.bottom ? { ...rect, rowStart: left, rowEnd: right } : null
  }
  clear() {
    this.reset([])
  }
  private reset(initial: string[]) {
    this.flow.reset()
    this.blend = null
    this.colors = initial
    this.bands = initial.map(coeff)
    this.stride = initial.length + 1
    if (this.film.length === W * H * this.stride) {
      this.film.fill(0)
      this.bed.fill(0)
    } else {
      this.film = new Float32Array(W * H * this.stride)
      this.bed = new Float32Array(this.film.length)
      this.scratch = new Float32Array(this.film.length)
    }
    this.phase.fill(0)
    this.invalidate(0, 0, W, H)
  }
  deposit(x: number, y: number, hex: string, grams: number) {
    this.blend = null
    const color = this.pigment(hex),
      stride = this.stride
    const center = (Math.round(y) * W + Math.round(x)) * stride
    const sourceDepth = this.film[center] + this.bed[center]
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
        const k = (j * W + i) * stride
        const height =
          edge > 0
            ? ((1 - wetFraction) * Math.sqrt(edge) + wetFraction * edge * edge) *
              (0.77 + 0.23 * edge - 0.09 * u + 0.065 * v)
            : 0
        // A neighbouring bank diverts part of the inflow into lower cells.
        // Normalize after this step so changing the route keeps the full dose.
        const bank =
          Math.max(0, this.film[k] + this.bed[k] - sourceDepth) / (0.35 + 0.12 * chargeDepth)
        const fill = height / (1 + bank * bank)
        this.scratch[k] = fill
        volume += fill
      }
    const scale = (grams * VOLUME_PER_GRAM) / volume
    for (let j = top; j <= bottom; j++)
      for (let i = left; i <= right; i++) {
        const k = (j * W + i) * stride,
          added = this.scratch[k] * scale
        if (added === 0) continue
        const previous = this.film[k]
        const cell = j * W + i
        if (previous && this.phase[cell] !== color) {
          const buried = this.bed[k] + previous
          for (let c = 1; c < stride; c++)
            this.bed[k + c] += ((this.film[k + c] - this.bed[k + c]) * previous) / buried
          this.bed[k] = buried
          this.film[k] = 0
        }
        this.phase[cell] = color
        this.film[k] += added
        for (let c = 1; c < stride; c++) this.film[k + c] = c === color ? 1 : 0
      }
  }
  seed() {
    this.reset(sample.map((p) => p.hex))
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
    this.blend = null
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
      stride = this.stride,
      data = this.film,
      acc = this.scratch
    const forwardX = dx / len,
      forwardY = dy / len
    // Project the outer levelling ellipse and keep its one-cell exchange border.
    const halfWidth = Math.hypot(32 * forwardX, 52 * forwardY) + 2
    const halfHeight = Math.hypot(32 * forwardY, 52 * forwardX) + 2
    const x0 = Math.max(0, Math.floor(x - halfWidth)),
      x1 = Math.min(W - 1, Math.ceil(x + halfWidth))
    const y0 = Math.max(0, Math.floor(y - halfHeight)),
      y1 = Math.min(H - 1, Math.ceil(y + halfHeight))
    this.invalidate(x0, y0, x1 + 1, y1 + 1)
    // Accumulate mass times absorption. At the boundary a parcel stays in the
    // outermost cell, so a knife stroke cannot create or discard pigment.
    for (let j = y0; j <= y1; j++) acc.fill(0, (j * W + x0) * stride, (j * W + x1 + 1) * stride)
    const add = (to: number, from: number, h: number) => {
      if (h && to !== from) this.phase[to / stride] = -1
      acc[to] += h
      for (let c = 1; c < stride; c++) acc[to + c] += h * data[from + c]
    }
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const k = (j * W + i) * stride,
          initialHeight = data[k]
        if (initialHeight === 0 && !this.bed[k]) continue
        const rx = i - x,
          ry = j - y
        const along = (rx * forwardX + ry * forwardY) / 23
        const across = (-rx * forwardY + ry * forwardX) / radius
        const distance2 = across * across + along * along
        if (distance2 >= 1) {
          add(k, k, initialHeight)
          continue
        }
        const contact = 1 - smooth((Math.sqrt(distance2) - 0.42) / 0.58)
        // A flat blade leaves a thin bed. Thick paint escapes toward the
        // sides and collects at the leading edge as contact pressure drops.
        if (this.bed[k]) this.lift(k, 1 - Math.exp(-0.17 * len * contact))
        this.phase[j * W + i] = -1
        const h = data[k]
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
        add((iy * W + ix) * stride, k, mobile * (1 - fx) * (1 - fy))
        add((iy * W + nextX) * stride, k, mobile * fx * (1 - fy))
        add((nextY * W + ix) * stride, k, mobile * (1 - fx) * fy)
        add((nextY * W + nextX) * stride, k, mobile * fx * fy)
      }
    // Slump steep banks while the blade is moving. Exchange a parcel
    // including its three absorption masses, always downhill and in bounds.
    const level = (a: number, b: number) => {
      const excess = Math.abs(acc[a] - acc[b]) - 0.4
      if (excess <= 0) return
      const high = acc[a] > acc[b] ? a : b,
        low = high === a ? b : a
      const volume = excess * 0.36 * Math.min(1, len / 3)
      this.phase[low / stride] = -1
      const fraction = volume / acc[high]
      acc[high] -= volume
      acc[low] += volume
      for (let c = 1; c < stride; c++) {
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
          const k = (j * W + i) * stride,
            direction = pass % 2 === 0 ? 1 : -1
          level(k, k + direction * stride)
          level(k, k + direction * W * stride)
        }
    }
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const k = (j * W + i) * stride,
          h = acc[k]
        data[k] = h
        for (let c = 1; c < stride; c++) data[k + c] = h > 0 ? acc[k + c] / h : 0
      }
  }
}
