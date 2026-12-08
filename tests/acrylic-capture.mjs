import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

// Run against the built app, once per revision, with the same viewport and input.
const [revision, url = 'http://127.0.0.1:3000'] = process.argv.slice(2)
if (!['before', 'after'].includes(revision)) throw Error('Choose before or after')
const directory = 'docs/evidence/acrylic/' + revision
await mkdir(directory, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.PAINT_CHROMIUM || undefined,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  for (const engine of ['WebGL', 'Canvas 2D']) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      deviceScaleFactor: 1,
      reducedMotion: 'reduce',
    })
    await page.goto(url)
    const toggle = page.getByRole('button', { name: engine, exact: true })
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await page.evaluate(() => document.fonts.ready)
    const canvas = page.locator('canvas')
    const rect = await canvas.boundingBox()
    const capture = (stage) =>
      canvas.screenshot({
        path: directory + '/' + (engine === 'WebGL' ? 'webgl' : 'canvas') + '-' + stage + '.png',
      })
    await capture('initial')
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    for (const [hex, mass] of [
      ['#EF6546', 12],
      ['#425FB3', 8],
      ['#F3E7CD', 6],
    ]) {
      await page.locator('#hex').fill(hex)
      await page.getByLabel('Amount', { exact: true }).fill(String(mass))
      await page.getByRole('button', { name: 'Dispense paint' }).click()
    }
    await expect(page.locator('.surface-foot')).toContainText('26.0 g')
    await capture('deposit')
    const move = ([x, y], steps = 1) =>
      page.mouse.move(rect.x + x * rect.width, rect.y + y * rect.height, { steps })
    const stroke = async (points) => {
      await move(points[0])
      await page.mouse.down()
      for (const point of points.slice(1)) await move(point, 12)
      await page.mouse.up()
    }
    const sweep = [
      [0.38, 0.57],
      [0.45, 0.51],
      [0.52, 0.4],
      [0.58, 0.42],
      [0.66, 0.48],
    ]
    await stroke(sweep)
    await capture('first')
    for (let n = 0; n < 6; n++) {
      const path = n % 2 === 0 ? [...sweep].reverse() : sweep
      await stroke(
        path.map(([x, y], i) => [x, y + (i === 2 ? 0.1 : 0.025) * (n % 2 === 0 ? 1 : -1)]),
      )
    }
    await capture('repeated')
    await expect(page.locator('.surface-foot')).toContainText('26.0 g')
    await page.close()
  }
} finally {
  await browser.close()
}
