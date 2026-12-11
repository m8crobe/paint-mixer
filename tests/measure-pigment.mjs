// Use the browser's PNG decoder to inspect the actual composited frame,
// including colour conversion, rather than reading the simulation coefficients.
export async function measure(page, png) {
  return page.evaluate(async (encoded) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + encoded
    await image.decode()
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
    context.drawImage(image, 0, 0)
    // Exclude the plate label, corner controls and floating toolbar.
    const { data } = context.getImageData(
      Math.floor(image.width * 0.14),
      Math.floor(image.height * 0.08),
      Math.floor(image.width * 0.72),
      Math.floor(image.height * 0.73),
    )
    const targets = [
      [242, 11, 33],
      [9, 169, 250],
      [193, 43, 232],
    ]
    const nearPigment = [0, 0, 0]
    let chromatic = 0,
      white = 0
    for (let k = 0; k < data.length; k += 4) {
      const r = data[k],
        g = data[k + 1],
        b = data[k + 2]
      if (Math.min(r, g, b) >= 244) white++
      if (Math.max(r, g, b) - Math.min(r, g, b) <= 65) continue
      chromatic++
      for (let c = 0; c < targets.length; c++) {
        const [cr, cg, cb] = targets[c]
        if (Math.max(Math.abs(r - cr), Math.abs(g - cg), Math.abs(b - cb)) <= 8) nearPigment[c]++
      }
    }
    return { chromatic, nearPigment, white }
  }, png.toString('base64'))
}
