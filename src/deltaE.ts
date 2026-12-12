// Linear sRGB → XYZ normalized to its D65 white point → CIELAB.
export function cieLab([r, g, b]: number[]) {
  const curve = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116)
  const x = curve(
    (0.4123907992659595 * r + 0.357584339383878 * g + 0.1804807884018343 * b) / (0.3127 / 0.329),
  )
  const y = curve(0.2126390058715104 * r + 0.715168678767756 * g + 0.0721923153607337 * b)
  const z = curve(
    (0.0193308187155918 * r + 0.119194779794626 * g + 0.9505321522496607 * b) / (0.3583 / 0.329),
  )
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}

const rad = Math.PI / 180
const hue = (a: number, b: number) => (Math.atan2(b, a) / rad + 360) % 360
const chromaFactor = (c: number) => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7))

// CIEDE2000, unit parametric factors. Hue differences cross the 0°/360° seam.
export function deltaE2000([l1, a1, b1]: number[], [l2, a2, b2]: number[]) {
  const meanC = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2
  const scale = 1.5 - 0.5 * chromaFactor(meanC)
  const c1 = Math.hypot(scale * a1, b1),
    c2 = Math.hypot(scale * a2, b2)
  const h1 = hue(scale * a1, b1),
    h2 = hue(scale * a2, b2)
  let dh = h2 - h1
  let h = (h1 + h2) / 2
  if (c1 * c2 === 0) {
    dh = 0
    h = h1 + h2
  } else if (Math.abs(dh) > 180) {
    dh += dh > 0 ? -360 : 360
    h += h < 180 ? 180 : -180
  }

  const l = (l1 + l2) / 2,
    c = (c1 + c2) / 2
  const t =
    1 -
    0.17 * Math.cos((h - 30) * rad) +
    0.24 * Math.cos(2 * h * rad) +
    0.32 * Math.cos((3 * h + 6) * rad) -
    0.2 * Math.cos((4 * h - 63) * rad)
  const lightness = (l2 - l1) / (1 + (0.015 * (l - 50) ** 2) / Math.sqrt(20 + (l - 50) ** 2))
  const chroma = (c2 - c1) / (1 + 0.045 * c)
  const hueDiff = (2 * Math.sqrt(c1 * c2) * Math.sin((dh * rad) / 2)) / (1 + 0.015 * c * t)
  const rotation = -2 * chromaFactor(c) * Math.sin(60 * rad * Math.exp(-(((h - 275) / 25) ** 2)))
  return Math.sqrt(lightness ** 2 + chroma ** 2 + hueDiff ** 2 + rotation * chroma * hueDiff)
}
