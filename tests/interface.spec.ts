import { test, expect, type Page } from '@playwright/test'

const tool = (page: Page, id: string) =>
  page.locator('.tooltray button').filter({ has: page.locator('[data-tool="' + id + '"]') })
async function capture(page: Page, name: string) {
  if (process.env.PAINT_UI_CAPTURE)
    await page.screenshot({ fullPage: true, path: 'docs/evidence/interface/' + name + '.png' })
}
async function start(page: Page) {
  await page.goto('./')
  await expect(page.locator('canvas')).toHaveAttribute('data-flow', 'settled', { timeout: 12000 })
  await page.evaluate(() => document.fonts.ready)
}
async function point(page: Page, x: number, y: number) {
  const box = (await page.locator('canvas').boundingBox())!
  return { x: box.width * x, y: box.height * y }
}
test('tool icons, conditional panels, retained dose and stable canvas', async ({ page }) => {
  await start(page)
  await capture(page, 'after')
  const canvas = page.locator('canvas')
  const pos = await canvas.boundingBox()
  await page.locator('#hex').fill('#1144CC')
  for (const [index, id] of ['mix', 'paint', 'pick', 'dropper', 'paint'].entries()) {
    const button = tool(page, id)
    await button.click()
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.tooltray [aria-pressed=true]')).toHaveCount(1)
    await expect(page.locator('.dispenser')).toHaveCount(id === 'paint' ? 1 : 0)
    await expect(page.locator('.sampled')).toHaveCount(id === 'pick' ? 1 : 0)
    expect(await canvas.boundingBox()).toEqual(pos)
    if (id === 'dropper' || id === 'paint')
      await expect(button.locator('[fill="#1144CC"]').first()).toBeVisible()
    if (index === 1) await page.locator('#mass').fill('2.7')
  }
  await expect(page.locator('#mass')).toHaveValue('2.7')
  await expect(page.locator('.weight')).toHaveText('26.0 g')
  const position = await point(page, 0.14, 0.47)
  await canvas.click({ position })
  await expect(page.locator('.weight')).toHaveText('28.7 g')
  await tool(page, 'pick').click()
  await canvas.click({ position })
  await expect(page.locator('.sampled code')).toHaveText('#1144CC')
  await tool(page, 'mix').click()
  await expect(page.locator('.sampled')).toHaveCount(0)
})
test('live drop weight follows pointer, fades and resets on next gesture', async ({ page }) => {
  await start(page)
  await tool(page, 'dropper').click()
  const box = (await page.locator('canvas').boundingBox())!
  const tip = page.getByRole('tooltip')
  await page.mouse.move(box.x + box.width * 0.13, box.y + box.height * 0.38)
  await page.mouse.down()
  await expect(tip).toBeVisible()
  const first = (await tip.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.22, box.y + box.height * 0.58)
  await expect
    .poll(() => tip.evaluate((el) => parseFloat(el.textContent!)))
    .toBeGreaterThanOrEqual(0.5)
  expect((await tip.boundingBox())!.x).toBeGreaterThan(first.x)
  await capture(page, 'dropper')
  await page.mouse.up()
  const numbers = await page.evaluate(() =>
    ['.weight', '.dose-tip'].map((selector) =>
      parseFloat(document.querySelector(selector)!.textContent!),
    ),
  )
  expect(numbers[0] - 26).toBeCloseTo(numbers[1], 5)
  await expect(tip).toHaveCount(0, { timeout: 2000 })
  // The outer corner belongs to the rounded panel. Verify the first in-bounds gesture.
  await page.mouse.click(box.x + 12, box.y + 12)
  await expect(page.locator('.dropper-tip')).toHaveClass(/below/)
  await expect(tip).toHaveText('0.1 g')
  await page.locator('#hex').fill('invalid')
  await page.locator('canvas').click()
  await expect(tip).toHaveCount(0)
})
test('picker uses surface data, replaces the tip, expires and ignores empty paint', async ({
  page,
}) => {
  await start(page)
  await page.locator('.language select').selectOption('ko')
  await page.locator('.theme').click()
  await tool(page, 'pick').click()
  const canvas = page.locator('canvas'),
    tip = page.getByRole('tooltip')
  const sample = async (x: number, y: number) => canvas.click({ position: await point(page, x, y) })
  await sample(0.37, 0.36)
  await expect(tip).toHaveText('Lacquer red · 레드')
  await sample(0.62, 0.35)
  await expect(tip).toHaveCount(1)
  await expect(tip).toHaveText('Sky blue · 스카이 블루')
  await expect(tip.locator('i')).toHaveCSS('background-color', 'rgb(9, 169, 250)')
  await capture(page, 'picker-ko')
  await expect(tip).toBeVisible()
  await expect(tip).toHaveCount(0, { timeout: 3200 })
  await expect(page.locator('.sampled code')).toHaveText('#09A9FA')
  await sample(0.5, 0.6)
  await expect(tip).toContainText('Violet')
  await sample(0.05, 0.1)
  await expect(tip).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText('물감이 없습니다')
})
test.describe('preferences', () => {
  test.use({ locale: 'fr-FR' })
  test('fallback language, state and rendered pixels across theme and language changes', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-write', 'clipboard-read'])
    await start(page)
    const root = page.locator('html'),
      language = page.locator('.language select'),
      canvas = page.locator('canvas')
    await expect(root).toHaveAttribute('lang', 'en')
    await expect(root).toHaveAttribute('data-theme', 'light')
    await tool(page, 'paint').click()
    await page.locator('#mass').fill('3.4')
    await canvas.click({ position: await point(page, 0.34, 0.37) })
    await page.locator('.mix-all').click()
    await language.selectOption('ko')
    await page.locator('.theme').click()
    await expect(canvas).toHaveAttribute('data-flow', 'settled', { timeout: 12000 })
    await expect(page.locator('.weight')).toHaveText('29.4 g')
    await expect(page.locator('.dispenser')).toContainText('정량 투입')
    await expect(page.locator('.selected-color')).toContainText('레드')
    // Exclude the rounded corners, where the panel behind the canvas changes theme.
    const bounds = (await canvas.boundingBox())!
    const surfaceImage = () =>
      page.screenshot({
        clip: {
          x: bounds.x + 18,
          y: bounds.y + 18,
          width: bounds.width - 36,
          height: bounds.height - 36,
        },
      })
    const image = await surfaceImage()
    const recipe = await page.locator('.recipe li').allTextContents()
    const node = await canvas.elementHandle()
    await language.selectOption('ja')
    await expect(page.locator('.selected-color')).toContainText('ラッカーレッド')
    await page.locator('.theme').click()
    await expect(page.locator('#mass')).toHaveValue('3.4')
    expect(await node!.evaluate((el) => el === document.querySelector('canvas'))).toBe(true)
    expect(await canvas.boundingBox()).toEqual(bounds)
    expect((await surfaceImage()).equals(image)).toBe(true)
    expect(await page.locator('.recipe li').allTextContents()).toEqual(recipe)
    await page.locator('.analysis .icon-button').click()
    await expect(page.getByRole('status')).toContainText('コピーしました')
    await page.locator('.theme').click()
    await page.reload()
    await expect(language).toHaveValue('ja')
    await expect(root).toHaveAttribute('data-theme', 'dark')
    await page.getByRole('button', { name: '使い方' }).click()
    await expect(page.getByRole('dialog')).toContainText('ペンキ缶')
    await page.keyboard.press('Escape')
    await language.selectOption('en')
    await expect(page.locator('.intro')).toContainText('Pick a color')
  })
})
test.describe('compact touch layouts', () => {
  test.use({
    locale: 'ja-JP',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  test('touch tip and panel placement, all languages at narrow widths', async ({ page }) => {
    await start(page)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
    const c = page.locator('canvas'),
      tip = page.getByRole('tooltip')
    const pos = await c.boundingBox()
    await tool(page, 'paint').tap()
    await expect(page.locator('#mass')).toBeInViewport()
    await capture(page, 'mobile-ja')
    await tool(page, 'dropper').tap()
    await c.tap({ position: await point(page, 0.14, 0.52) })
    await expect(tip).toHaveText('0.1 g')
    await expect(page.locator('.weight')).toHaveText('26.1 g')
    await page.locator('.theme').tap()
    await tool(page, 'pick').tap()
    expect(await c.boundingBox()).toEqual(pos)
    await c.tap({ position: await point(page, 0.62, 0.35) })
    await expect(tip).toContainText('スカイブルー')
    await expect(page.locator('.sampled code')).toHaveText('#09A9FA')
    await capture(page, 'mobile-dark')
    for (const width of [320, 390, 768, 1024, 1280]) {
      await page.setViewportSize({ width, height: 844 })
      for (const lang of ['en', 'ko', 'ja']) {
        await page.locator('.language select').selectOption(lang)
        const overflow = await page.evaluate(() =>
          [
            document.documentElement,
            ...document.querySelectorAll('.top-inner,.panel,.tooltray,.readout,.code-row'),
          ]
            .filter((el) => el.scrollWidth > el.clientWidth + 1)
            .map((el) => el.className || el.tagName),
        )
        expect(overflow, lang + ' ' + width).toEqual([])
      }
    }
  })
})
test.describe('blocked storage', () => {
  test.use({ locale: 'ko-KR' })
  test('Korean browser and in-session choices work without storage', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw Error('blocked')
        },
      }),
    )
    await start(page)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
    await page.locator('.language select').selectOption('ja')
    await page.locator('.theme').click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja')
  })
})

test('tube draws one continuous curved trail with 1.3 g over 1200 ms', async ({ page }) => {
  test.setTimeout(60000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await start(page)
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await tool(page, 'dropper').click()
  const canvas = page.locator('canvas')
  const box = (await canvas.boundingBox())!
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)))
  const move = (i: number) =>
    page.mouse.move(
      box.x + box.width * (0.15 + (i * 0.7) / 60),
      box.y + box.height * (0.48 - 0.2 * Math.sin((i * Math.PI) / 30)),
    )
  await move(0)
  await page.mouse.down()
  for (let i = 1; i <= 60; i++) {
    await move(i)
    await page.clock.runFor(20)
  }
  await page.mouse.up()
  await page.clock.runFor(1700)
  await expect(page.locator('.weight')).toHaveText('1.3 g')
  await tool(page, 'mix').click({ force: true })
  await expect(canvas).toHaveAttribute('data-flow', 'settled')
  if (process.env.PAINT_UI_CAPTURE)
    await canvas.screenshot({ path: 'docs/evidence/interface/trail-after.png' })
  await tool(page, 'pick').click({ force: true })
  for (let i = 2; i < 60; i += 5) {
    await move(i)
    await page.mouse.down()
    await page.mouse.up()
    await expect(page.locator('.sampled code')).toHaveText('#F20B21')
  }
})

test('an 80 ms flick leaves both renderers usable at 0.1 g', async ({ page }) => {
  test.setTimeout(60000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.clock.install()
  await start(page)
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ force: true })
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)))
  for (const engine of ['WebGL', 'Canvas 2D']) {
    await button('Render lab')
    await button(engine)
    await page.keyboard.press('Escape')
    await button('Reset')
    await tool(page, 'dropper').click({ force: true })
    const c = page.locator('canvas')
    const r = (await c.boundingBox())!
    const move = (i: number) =>
      page.mouse.move(
        r.x + r.width * (0.13 + (0.74 * i) / 4),
        r.y + r.height * (0.5 + 0.17 * Math.sin((Math.PI * i) / 2)),
      )
    await move(0)
    await page.mouse.down()
    for (let i = 1; i <= 4; i++) {
      await page.clock.runFor(20)
      await move(i)
    }
    await page.mouse.up()
    await page.clock.runFor(1800)
    await expect(c).toHaveAttribute('data-flow', 'settled')
    await expect(page.locator('.weight')).toHaveText('0.1 g')
    await tool(page, 'paint').click({ force: true })
    await page.mouse.click(r.x + r.width * 0.5, r.y + r.height * 0.5)
    await page.clock.runFor(1800)
    await expect(c).toHaveAttribute('data-flow', 'settled')
    await expect(page.locator('.weight')).toHaveText('5.1 g')
  }
  expect(errors).toEqual([])
})
