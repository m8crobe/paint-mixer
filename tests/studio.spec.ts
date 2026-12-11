import { test, expect, type Page } from '@playwright/test'
async function enginePanel(page: Page) {
  await page.getByRole('button', { name: 'Render lab', exact: true }).click()
}
async function selectEngine(page: Page, name: string) {
  await enginePanel(page)
  const toggle = page.getByRole('button', { name, exact: true })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
}
async function drag(page: Page) {
  const rect = (await page.locator('canvas').boundingBox())!
  await page.mouse.move(rect.x + rect.width * 0.35, rect.y + rect.height * 0.57)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width * 0.6, rect.y + rect.height * 0.38, { steps: 12 })
  await page.mouse.up()
}
test('engine switch, pointer mixing, normal canvas and ratio preservation', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  for (const name of ['WebGL', 'Canvas 2D']) {
    await selectEngine(page, name)
    const c = page.locator('canvas')
    await expect(c).toHaveAttribute('data-flow', 'settled')
    const before = await c.screenshot()
    await drag(page)
    expect((await c.screenshot()).equals(before)).toBe(false)
    await expect(page.locator('.weight')).toContainText('26.0 g')
  }
  await expect(page.getByLabel('Expand canvas')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Dispense paint' })).toHaveCount(0)
  expect(errors).toEqual([])
})
test('custom hex, picker, saved colors, exact grams and all copy formats', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./')
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  const code = page.locator('#hex')
  await code.fill('invalid')
  await expect(code).toHaveAttribute('aria-invalid', 'true')
  await code.fill('#123456')
  await page.getByLabel('Save custom pigment').click()
  await page.getByLabel('Color picker', { exact: true }).fill('#aaccbb')
  await expect(code).toHaveValue('#AACCBB')
  await page.reload()
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await page.getByLabel('Saved #123456').click()
  await expect(code).toHaveValue('#123456')
  await page.getByRole('button', { name: 'Paint', exact: true }).click()
  await page.getByLabel('Amount', { exact: true }).fill('0')
  await expect(page.locator('#mass')).toHaveAttribute('aria-invalid', 'true')
  await page.locator('canvas').click()
  await expect(page.locator('.weight')).toHaveText('0.0 g')
  await page.getByLabel('Amount', { exact: true }).fill('7.5')
  await page.locator('canvas').click()
  await expect(page.locator('.recipe li')).toContainText('100.0%')
  await expect(page.locator('.weight')).toContainText('7.5 g')
  for (const [format, value] of [
    ['HEX', '#123456'],
    ['RGB', 'rgb(18, 52, 86)'],
    ['HSL', 'hsl(210, 65%, 20%)'],
  ]) {
    await page.getByLabel('Color code format').selectOption(format)
    await page.getByLabel('Copy color code').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(value)
  }
})
test('continuous pour stops on release and reset clears recipe', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /^Dropper/ }).focus()
  await page.keyboard.press('2')
  await expect(page.getByRole('button', { name: /^Dropper/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  const r = (await page.locator('canvas').boundingBox())!
  await page.mouse.move(r.x + r.width * 0.42, r.y + r.height * 0.5)
  await page.mouse.down()
  await page.waitForTimeout(340)
  await page.mouse.up()
  const mass = await page.locator('.weight').innerText()
  expect(parseFloat(mass)).toBeGreaterThanOrEqual(26.3)
  await page.waitForTimeout(220)
  await expect(page.locator('.weight')).toHaveText(mass)
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await expect(page.getByText('Empty palette')).toBeVisible()
  await expect(page.getByLabel('Copy color code')).toBeDisabled()
  await page.getByRole('button', { name: 'Studio guide' }).click()
  await page.getByRole('button', { name: 'Load sample palette' }).click()
  await expect(page.locator('.weight')).toHaveText('26.0 g')
  await expect(page.locator('.recipe li')).toHaveText([
    /Lacquer red.*7.0 g/,
    /Sky blue.*7.0 g/,
    /Violet.*12.0 g/,
  ])
})
test('renderer comparison exposes both models and fallback preserves the scene', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'Render lab', exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('#1C1B4E')
  await expect(page.getByRole('dialog')).toContainText('#5A2B8C')
  await page.keyboard.press('Escape')
  await page
    .locator('canvas')
    .evaluate((c: HTMLCanvasElement) =>
      c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(),
    )
  await enginePanel(page)
  await expect(page.getByRole('button', { name: 'Canvas 2D', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.locator('.weight')).toContainText('26.0 g')
})
test('unavailable WebGL initializes a usable Canvas 2D surface', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (kind: string, ...args: unknown[]) {
        if (kind === 'webgl2') return null
        return Reflect.apply(original, this, [kind, ...args])
      },
    })
  })
  await page.goto('./')
  await enginePanel(page)
  await expect(page.getByRole('button', { name: 'WebGL', exact: true })).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Paint', exact: true }).click()
  await page.locator('canvas').click()
  await expect(page.locator('.recipe-head')).toContainText('31.0 g')
})
test.describe('touch', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  })
  test('touch pour and spatula drag without horizontal overflow', async ({ page, context }) => {
    await page.goto('./')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const surfaceWidth = (await page.locator('.surface').boundingBox())!.width
    await page.getByRole('button', { name: 'Paint', exact: true }).click()
    for (const panel of ['.library', '.dispenser']) {
      expect(
        Math.abs((await page.locator(panel).boundingBox())!.width - surfaceWidth),
      ).toBeLessThan(2)
    }
    await page.getByRole('button', { name: /^Dropper/ }).tap()
    const rect = (await page.locator('canvas').boundingBox())!,
      x = rect.x + rect.width * 0.43,
      y = rect.y + rect.height * 0.5
    const client = await context.newCDPSession(page)
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }],
    })
    await page.waitForTimeout(230)
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    expect(parseFloat(await page.locator('.weight').innerText())).toBeGreaterThanOrEqual(26.3)
    await page.getByRole('button', { name: /^Spatula/ }).tap()
    await expect(page.locator('canvas')).toHaveAttribute('data-flow', 'settled')
    const before = await page.locator('canvas').screenshot()
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }],
    })
    for (let n = 1; n <= 8; n++)
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + n * 5, y: y - n * 2 }],
      })
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: [],
    })
    expect((await page.locator('canvas').screenshot()).equals(before)).toBe(false)
  })
})

test('partial redraw matches a full reconstruction in each engine', async ({ page }) => {
  await page.goto('./')
  for (const [engine, other] of [
    ['Canvas 2D', 'WebGL'],
    ['WebGL', 'Canvas 2D'],
  ]) {
    await selectEngine(page, engine)
    await drag(page)
    const canvas = page.locator('canvas')
    await expect(canvas).toHaveAttribute('data-flow', 'settled')
    const partial = await canvas.screenshot()
    await selectEngine(page, other)
    await selectEngine(page, engine)
    expect((await canvas.screenshot()).equals(partial)).toBe(true)
  }
})

test('invalid saved swatches and denied clipboard leave paint controls usable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem('paint-mixer:swatches', '{')
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(Error('Denied')) },
    })
  })
  await page.goto('./')
  await page.getByLabel('Copy color code').click()
  await expect(page.getByRole('status')).toContainText('select the code')
  await page.locator('.presets summary').click()
  await page.getByRole('button', { name: 'Ultramarine', exact: true }).click()
  await expect(page.locator('.selected-color')).toContainText('Ultramarine')
  await page.getByRole('button', { name: 'Paint', exact: true }).click()
  await page.getByLabel('Increase amount').click()
  await page.locator('canvas').click()
  await expect(page.locator('.recipe-head')).toContainText('32.0 g')
})

test('a released pour keeps spreading at fixed weight and then sleeps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.goto('./')
  await selectEngine(page, 'Canvas 2D')
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await page.getByRole('button', { name: /^Dropper/ }).click()
  const canvas = page.locator('canvas')
  const bounds = (await canvas.boundingBox())!
  const now = await page.evaluate(() => Date.now())
  await page.clock.pauseAt(new Date(now + 1000))
  await page.mouse.move(bounds.x + bounds.width * 0.52, bounds.y + bounds.height * 0.48)
  await page.mouse.down()
  await page.clock.runFor(300)
  await page.mouse.up()
  const weight = page.locator('.weight')
  await expect(weight).toHaveText('0.4 g')
  await expect(canvas).toHaveAttribute('data-flow', 'moving')
  // Read the Canvas 2D bitmap directly. The tooltip fades on the compositor's clock
  // independently of the simulated animation frames advanced by page.clock.
  const bitmap = () => canvas.evaluate((node: HTMLCanvasElement) => node.toDataURL())
  const released = await bitmap()
  await page.clock.runFor(1600)
  await expect(canvas).toHaveAttribute('data-flow', 'settled')
  const settled = await bitmap()
  expect(settled === released).toBe(false)
  await page.clock.runFor(500)
  expect((await bitmap()) === settled).toBe(true)
  await expect(weight).toHaveText('0.4 g')
})
