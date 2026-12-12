export type Region = { left: number; top: number; right: number; bottom: number }

// A depth-averaged, overdamped film. Face flux consists of a transient pour
// impulse and a downhill pressure term. Each face transfers pigment with volume.
export class FilmFlow {
  private impulseX: Float32Array
  private impulseY: Float32Array
  private region: Region | null = null
  private ticks = 0
  constructor(
    private width: number,
    private height: number,
  ) {
    this.impulseX = new Float32Array(width * height)
    this.impulseY = new Float32Array(width * height)
  }
  get moving() {
    return this.ticks > 0
  }
  reset() {
    this.impulseX.fill(0)
    this.impulseY.fill(0)
    this.region = null
    this.ticks = 0
  }
  wake(left: number, top: number, right: number, bottom: number) {
    const old = this.region
    this.region = {
      left: Math.max(0, Math.min(old?.left ?? this.width, Math.floor(left) - 12)),
      top: Math.max(0, Math.min(old?.top ?? this.height, Math.floor(top) - 12)),
      right: Math.min(this.width, Math.max(old?.right ?? 0, Math.ceil(right) + 13)),
      bottom: Math.min(this.height, Math.max(old?.bottom ?? 0, Math.ceil(bottom) + 13)),
    }
    this.ticks = 26
  }
  impact(x: number, y: number, radius: number, strength: number) {
    const reach = radius * 1.65
    this.wake(x - reach, y - reach, x + reach, y + reach)
    for (let j = Math.max(0, Math.floor(y - reach)); j < Math.min(this.height, y + reach); j++) {
      for (let i = Math.max(0, Math.floor(x - reach)); i < Math.min(this.width, x + reach); i++) {
        const u = (i - x) / radius,
          v = (j - y) / radius
        const weight = Math.max(0, 1 - (u * u + v * v) / 2.72)
        const k = j * this.width + i
        // Fade into the previous current at the circular footprint. Damping
        // the whole bounding box would stamp its straight edges into the gloss.
        const impact = weight * strength
        this.impulseX[k] = this.impulseX[k] * (1 - 0.35 * impact) + u * 0.68 * impact
        this.impulseY[k] = this.impulseY[k] * (1 - 0.35 * impact) + v * 0.68 * impact
      }
    }
  }
  // One 30 Hz simulation step. Alternate traversal to cancel scan bias.
  step(d: Float32Array, stride = 4, bed?: Float32Array, phase?: Int32Array): Region | null {
    if (!this.region || !this.ticks) return null
    const box = this.region,
      forward = this.ticks % 2 === 0,
      sign = forward ? 1 : -1
    const mobility = Math.min(1, this.ticks / 8)
    const exchange = (a: number, b: number, drift: number, weight: number) => {
      const ia = a * stride,
        ib = b * stride
      const ha = d[ia],
        hb = d[ib]
      if (ha + hb < 0.001) return
      if (phase && ha > 0 && hb > 0 && phase[a] !== phase[b]) return
      const slope = ha - hb + (bed ? bed[ia] - bed[ib] : 0)
      const pinning = ha < 0.12 || hb < 0.12 ? 0.2 : 0.042
      if (!drift && Math.abs(slope) <= pinning) return
      const pressure = Math.sign(slope) * Math.max(0, Math.abs(slope) - pinning)
      const flux = weight * (0.34 * pressure + drift * (drift > 0 ? ha : hb))
      const from = flux > 0 ? ia : ib,
        to = flux > 0 ? ib : ia
      const volume = Math.min(d[from] * 0.52, Math.abs(flux))
      if (volume < 0.00001) return
      const old = d[to],
        total = old + volume
      // Two occupied cells of the same pure phase have identical fractions.
      if (!phase || !old || phase[a] < 1) {
        for (let c = 1; c < stride; c++) d[to + c] += ((d[from + c] - d[to + c]) * volume) / total
      }
      if (phase && !old) phase[flux > 0 ? b : a] = phase[flux > 0 ? a : b]
      d[to] = total
      d[from] -= volume
    }
    // Fade the solver out through a halo when an older pool crosses the
    // work rectangle. A hard no-flux wall here leaves a visible square.
    const edgeWeight = (p: number, lo: number, hi: number, limit: number) => {
      const distance = Math.min(lo === 0 ? 20 : p - lo, hi === limit ? 20 : hi - 1 - p)
      const t = Math.min(1, distance / 20)
      return t * t * (3 - 2 * t)
    }
    for (let row = box.top; row < box.bottom; row++) {
      const j = forward ? row : box.bottom - 1 - (row - box.top)
      const rowWeight = mobility * edgeWeight(j, box.top, box.bottom, this.height)
      for (let col = box.left; col < box.right; col++) {
        const i = forward ? col : box.right - 1 - (col - box.left),
          k = j * this.width + i
        const ix = this.impulseX[k],
          iy = this.impulseY[k]
        if (ix) this.impulseX[k] = ix * 0.86
        if (iy) this.impulseY[k] = iy * 0.86
        if (
          !d[k * stride] &&
          (col + 1 === box.right || !d[(k + sign) * stride]) &&
          (row + 1 === box.bottom || !d[(k + sign * this.width) * stride])
        )
          continue
        const weight = rowWeight * edgeWeight(i, box.left, box.right, this.width)
        if (col + 1 < box.right) exchange(k, k + sign, sign * ix * 0.64, weight)
        if (row + 1 < box.bottom) exchange(k, k + sign * this.width, sign * iy * 0.64, weight)
      }
    }
    if (--this.ticks === 0) this.reset()
    return box
  }
}
