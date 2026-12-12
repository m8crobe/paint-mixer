import { W, H, type Damage } from './field'
export function surface(h: number) {
  return (1.45 * h) / (1 + 0.035 * h) + (2.25 * h) / (0.27 + h)
}

// Cache projected slopes, reflection spread and contact coverage in one RGBA texel.
export class Geometry {
  private optical = new Float32Array(W * H)
  private data = new Float32Array(W * H * 4)
  update(d: Float32Array, dirty: Damage) {
    const { optical, data } = this
    // The field damage includes the normal, projected view and shadow halos.
    // Cache slopes once so neighbouring output pixels can interpolate them.
    for (let y = dirty.top; y < dirty.bottom; y++) {
      const up = Math.max(0, y - 1) * W,
        down = Math.min(H - 1, y + 1) * W
      // Smooth optical height only. Leave the thickness, pigment and contact
      // line untouched, even for a thread deposited between grid points.
      for (let x = dirty.rowStart[y]; x < dirty.rowEnd[y]; x++) {
        const i = y * W + x
        const l = Math.max(0, x - 1),
          r = Math.min(W - 1, x + 1)
        const centre = 4 * d[i * 4]
        const axial =
          2 * (d[4 * (y * W + l)] + d[4 * (y * W + r)] + d[4 * (up + x)] + d[4 * (down + x)])
        const corners = d[4 * (up + l)] + d[4 * (up + r)] + d[4 * (down + l)] + d[4 * (down + r)]
        optical[i] = surface((centre + axial + corners) / 16)
      }
    }
    for (let y = dirty.top; y < dirty.bottom; y++) {
      const up = Math.max(0, y - 4) * W,
        down = Math.min(H - 1, y + 4) * W
      const farUp = Math.max(0, y - 6) * W,
        farDown = Math.min(H - 1, y + 6) * W
      const row = y * W
      for (let x = dirty.rowStart[y]; x < dirty.rowEnd[y]; x++) {
        const left = Math.max(0, x - 4),
          right = Math.min(W - 1, x + 4)
        const nw = optical[up + left],
          ne = optical[up + right]
        const sw = optical[down + left],
          se = optical[down + right]
        const west = row + Math.max(0, x - 6),
          east = row + Math.min(W - 1, x + 6)
        const north = farUp + x,
          south = farDown + x
        const i = row + x,
          k = i * 4
        data[k] = (optical[west] - optical[east]) / 12 + (nw + sw - ne - se) / 16
        data[k + 1] = (optical[north] - optical[south]) / 12 + (nw + ne - sw - se) / 16
        // A large local second difference indicates a reflected highlight
        // sweeping through more than a pixel. Blur the light source there.
        const curve =
          Math.abs(optical[west] + optical[east] - 2 * optical[i]) +
          Math.abs(optical[north] + optical[south] - 2 * optical[i])
        data[k + 2] = Math.max(0, Math.min(1, (curve - 0.32) * 0.58))
        const dx = d[4 * (row + Math.min(W - 1, x + 1))] - d[4 * (row + Math.max(0, x - 1))]
        const dy = d[4 * (Math.min(H - 1, y + 1) * W + x)] - d[4 * (Math.max(0, y - 1) * W + x)]
        data[k + 3] = Math.max(0.008, Math.min(0.12, 0.36 * Math.sqrt(dx * dx + dy * dy)))
      }
    }

    return data
  }
}
