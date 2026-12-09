import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

// Run against the built app, once per revision, with the same viewport and input.
const [revision, url = 'http://127.0.0.1:3000'] = process.argv.slice(2)
if (!['before', 'after'].includes(revision)) throw Error('Choose before or after')
const directory = 'docs/evidence/liquid/' + revision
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
      reducedMotion: 'no-preference',
    })
    await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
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
    if (revision === 'after') await expect(canvas).toHaveAttribute('data-flow', 'settled')
    await capture('initial')
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    const move = ([x, y], steps = 1) =>
      page.mouse.move(rect.x + x * rect.width, rect.y + y * rect.height, { steps })
    const now = await page.evaluate(() => Date.now())
    await page.clock.pauseAt(new Date(now + 1000))
    await page.locator('#hex').fill('#D62F3B')
    await page.getByLabel('Amount', { exact: true }).fill('10')
    await page.getByRole('button', { name: 'Dispense paint' }).click({ force: true })
    const settle = async () => {
      await page.clock.runFor(1600)
      if (revision === 'after') await expect(canvas).toHaveAttribute('data-flow', 'settled')
    }
    await page.clock.runFor(32)
    if (revision === 'after') await expect(canvas).toHaveAttribute('data-flow', 'moving')
    await expect(page.locator('.surface-foot .mono')).toHaveText('10.0 g')
    await capture('fresh')
    await settle()
    await capture('single')
    await page.getByRole('button', { name: /^Pour/ }).click({ force: true })
    const pour = async (point, ms, showStream = false) => {
      await move(point)
      await page.mouse.down()
      if (showStream) {
        await page.clock.runFor(900)
        await capture('pouring')
      }
      await page.clock.runFor(ms - (showStream ? 900 : 0))
      await page.mouse.up()
    }
    await pour([0.65, 0.48], 1900, true)
    await expect(page.locator('.surface-foot .mono')).toHaveText('16.0 g')
    await settle()
    await capture('expansion')
    await page.locator('#hex').fill('#008FCB')
    await pour([0.51, 0.48], 2900)
    await expect(page.locator('.surface-foot .mono')).toHaveText('25.0 g')
    await settle()
    await capture('contact')
    await page.getByRole('button', { name: /^Spatula/ }).click({ force: true })
    const stroke = async (points) => {
      await move(points[0])
      await page.mouse.down()
      for (const point of points.slice(1)) {
        await move(point, 12)
        await page.clock.runFor(64)
      }
      await page.mouse.up()
    }
    const sweep = [
      [0.49, 0.48],
      [0.52, 0.53],
      [0.58, 0.47],
      [0.65, 0.41],
      [0.7, 0.46],
    ]
    await stroke(sweep)
    await settle()
    await capture('first')
    for (let n = 0; n < 6; n++) {
      const path = n % 2 === 0 ? [...sweep].reverse() : sweep
      await stroke(
        path.map(([x, y], i) => [x, y + (i === 2 ? 0.1 : 0.025) * (n % 2 === 0 ? 1 : -1)]),
      )
    }
    await settle()
    await capture('repeated')
    await page.screenshot({
      path: directory + '/' + engine.split(' ')[0] + '-workspace.png',
      fullPage: true,
    })
    await expect(page.locator('.surface-foot')).toContainText('25.0 g')
    await page.close()
  }
} finally {
  await browser.close()
}
