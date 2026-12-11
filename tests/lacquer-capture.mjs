import { chromium, expect } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'

const [revision = 'after', url = 'http://127.0.0.1:3000', series = 'wet-paint'] =
  process.argv.slice(2)
if (!['before', 'after'].includes(revision)) throw Error('Choose before or after')
if (!['wet-paint', 'lacquer'].includes(series)) throw Error('Choose a material series')
const output = 'docs/evidence/' + series + '/' + revision
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.PAINT_CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader'],
})
const measurements = {}
// Use the browser's PNG decoder to inspect the actual composited frame,
// including colour conversion, rather than reading the simulation coefficients.
async function measure(page, png) {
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
try {
  for (const [id, label] of [
    ['webgl', 'WebGL'],
    ['canvas', 'Canvas 2D'],
  ]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
    await page.goto(url)
    const toggle = page.getByRole('button', { name: label, exact: true })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    const canvas = page.locator('canvas')
    await expect(canvas).toHaveAttribute('data-flow', 'settled')
    await page.evaluate(() => document.fonts.ready)
    measurements[id] = {}
    const shot = async (stage) => {
      const png = await canvas.screenshot({ path: output + '/' + id + '-' + stage + '.png' })
      const stats = await measure(page, png)
      measurements[id][stage] = stats
    }
    await shot('sample')
    if (id === 'webgl') await page.screenshot({ path: output + '/workspace.png', fullPage: true })
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    const now = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(new Date(now + 500))
    const settle = async () => {
      await page.clock.runFor(1600)
      await expect(canvas).toHaveAttribute('data-flow', 'settled')
    }
    await page.locator('#hex').fill('#F20B21')
    await page.getByLabel('Amount', { exact: true }).fill('8')
    await page.getByRole('button', { name: 'Dispense paint' }).click({ force: true })
    if (series === 'wet-paint') {
      await page.clock.runFor(32)
      await expect(canvas).toHaveAttribute('data-flow', 'moving')
      await shot('fresh')
    }
    await settle()
    await shot('drop')
    const bounds = await canvas.boundingBox()
    const move = ([x, y], steps = 1) =>
      page.mouse.move(bounds.x + x * bounds.width, bounds.y + y * bounds.height, { steps })
    await page.locator('#hex').fill('#09A9FA')
    await page.getByRole('button', { name: /^Pour/ }).click({ force: true })
    await move([0.516, 0.46])
    await page.mouse.down()
    await page.clock.runFor(1900)
    await page.mouse.up()
    await settle()
    await expect(page.locator('.surface-foot .mono')).toHaveText('14.0 g')
    await shot('contact')
    await page.getByRole('button', { name: /^Spatula/ }).click({ force: true })
    const sweep = [
      [0.48, 0.47],
      [0.53, 0.5],
      [0.58, 0.49],
      [0.64, 0.42],
      [0.69, 0.46],
    ]
    const stroke = async (points) => {
      await move(points[0])
      await page.mouse.down()
      for (const point of points.slice(1)) {
        await move(point, 12)
        await page.clock.runFor(64)
      }
      await page.mouse.up()
    }
    await stroke(sweep)
    await settle()
    await shot('stroke')
    if (series === 'wet-paint') {
      for (let n = 0; n < 6; n++) {
        const sign = n % 2 === 0 ? 1 : -1
        const path = sign === 1 ? [...sweep].reverse() : sweep
        await stroke(path.map(([x, y], i) => [x, y + sign * (i === 2 ? 0.1 : 0.025)]))
      }
      await settle()
      await shot('repeated')
    }
    await expect(page.locator('.surface-foot .mono')).toHaveText('14.0 g')
    await page.close()
  }
  await writeFile(output + '/pixels.json', JSON.stringify(measurements, null, 2) + '\n')
  if (revision === 'after') {
    for (const [id, scenes] of Object.entries(measurements)) {
      for (const [stage, stats] of Object.entries(scenes)) {
        expect(stats.white, id + ' ' + stage + ' white reflection').toBeGreaterThan(10)
      }
      for (const count of scenes.sample.nearPigment)
        expect(count, id + ' sample pigment').toBeGreaterThan(1000)
      expect(scenes.drop.nearPigment[0] / scenes.drop.chromatic, id + ' red body').toBeGreaterThan(
        0.45,
      )
    }
  }
} finally {
  await browser.close()
}
