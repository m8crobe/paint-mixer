import { test, expect, type Page } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { measure } from './measure-pigment.mjs'
const evidence = 'docs/evidence/color-studio'
async function capture(page: Page, name: string, full = false) {
  if (!process.env.PAINT_CAPTURE) return
  await mkdir(evidence, { recursive: true })
  const path = evidence + '/' + name + '.png'
  if (full) await page.screenshot({ path, fullPage: true })
  else await page.locator('.surface').screenshot({ path })
}
test('ten taps, delayed hold ticks, cancellation and recent source colors', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const canvas = page.locator('canvas'),
    weight = page.locator('.weight')
  await button('Reset').click()
  await page.locator('#hex').fill('rgb(239, 101, 70)')
  await expect(page.getByLabel('G channel')).toHaveValue('101')
  await expect(button('Recent #EF6546')).toHaveCount(0)
  await button('Dropper').click()
  const r = (await canvas.boundingBox())!
  await page.mouse.move(r.x + r.width * 0.48, r.y + r.height * 0.5)
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)))
  for (let i = 0; i < 10; i++)
    await page.mouse.click(r.x + r.width * (0.35 + i * 0.025), r.y + r.height * 0.5)
  await expect(weight).toHaveText('1.0 g')
  await expect(page.getByRole('tooltip')).toHaveText('0.1 g')
  await expect(button('Recent #EF6546')).toHaveCount(1)
  await page.mouse.down()
  await expect(page.getByRole('tooltip')).toHaveText('0.1 g')
  await page.clock.fastForward(500)
  await expect(page.getByRole('tooltip')).toHaveText('0.6 g')
  await page.mouse.move(r.x + r.width * 0.68, r.y + r.height * 0.5)
  await expect(weight).toHaveText('1.6 g')
  // Capture a falling bead while its 95 ms flight is in progress.
  await page.clock.runFor(50)
  await capture(page, 'dropper')
  await canvas.evaluate((el) =>
    el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 1 })),
  )
  await page.clock.runFor(350)
  await page.mouse.up()
  await expect(weight).toHaveText('1.6 g')
  await page.reload()
  await button('Recent #EF6546').click()
  await expect(page.locator('#hex')).toHaveValue('#EF6546')
  await expect(button('Saved #EF6546')).toHaveCount(0)
})
for (const engine of ['WebGL', 'Canvas 2D']) {
  test(engine + ' layers, local sampling and whole mix', async ({ page, context }) => {
    test.setTimeout(80000)
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.goto('./')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Render lab').click()
    await button(engine).click()
    await page.keyboard.press('Escape')
    const canvas = page.locator('canvas'),
      weight = page.locator('.weight')
    const settle = () => expect(canvas).toHaveAttribute('data-flow', 'settled', { timeout: 12000 })
    const id = engine === 'WebGL' ? 'webgl' : 'canvas'
    await settle()
    await capture(page, id + '-workspace', true)
    const gloss = await measure(page, await canvas.screenshot())
    expect(gloss.white).toBeGreaterThan(10)
    expect(Math.min(...gloss.nearPigment)).toBeGreaterThan(1000)
    if (process.env.PAINT_CAPTURE)
      await writeFile(evidence + '/' + id + '-pixels.json', JSON.stringify(gloss, null, 2) + '\n')
    await button('Reset').click()
    const click = async (x: number, y: number) => {
      await canvas.scrollIntoViewIfNeeded()
      const rect = (await canvas.boundingBox())!
      await page.mouse.click(rect.x + rect.width * x, rect.y + rect.height * y)
    }
    const put = async (hex: string, g: string, x: number, y: number) => {
      await page.locator('#hex').fill(hex)
      const before = await weight.innerText()
      await button('Paint').click()
      await page.getByLabel('Amount', { exact: true }).fill(g)
      await expect(weight).toHaveText(before)
      await click(x, y)
      await settle()
    }
    const pick = async (x: number, y: number) => {
      await button('Color picker').click()
      await click(x, y)
      return page.locator('.sampled code')
    }
    await put('#F20B21', '10', 0.42, 0.5)
    await expect(await pick(0.42, 0.5)).toHaveText('#F20B21')
    await pick(0.83, 0.22)
    await expect(page.locator('.sampled code')).toHaveCount(0)
    await put('#09A9FA', '2', 0.49, 0.49)
    await expect(await pick(0.49, 0.49)).toHaveText('#09A9FA')
    await expect(weight).toHaveText('12.0 g')
    await capture(page, id + '-overlap')
    await expect(page.getByRole('button', { name: /^Recent #/ }).first()).toHaveAccessibleName(
      'Recent #09A9FA',
    )
    await page.locator('#hex').fill('#007811')
    await button('Use color').click()
    await expect(page.locator('#hex')).toHaveValue('#09A9FA')
    await page.getByLabel('sampled color format').selectOption('RGB')
    await button('Copy sampled color').click()
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe('rgb(9, 169, 250)')
    await page.getByLabel('sampled color format').selectOption('HEX')
    await button('Spatula').click()
    await canvas.scrollIntoViewIfNeeded()
    const r = (await canvas.boundingBox())!
    await page.mouse.move(r.x + r.width * 0.395, r.y + r.height * 0.49)
    await page.mouse.down()
    await page.mouse.move(r.x + r.width * 0.52, r.y + r.height * 0.49, { steps: 10 })
    await page.mouse.up()
    await settle()
    await expect(await pick(0.49, 0.49)).not.toHaveText('#09A9FA')
    await expect(await pick(0.33, 0.49)).toHaveText('#F20B21')
    await capture(page, id + '-local-mix')
    const prediction = await page.locator('.result-swatch span').innerText()
    const recipe = await page.locator('.recipe li').allTextContents()
    await button('Mix all').click()
    await expect(canvas).toHaveAttribute('data-flow', 'moving')
    await settle()
    await expect(await pick(0.49, 0.49)).toHaveText(prediction)
    await expect(await pick(0.33, 0.49)).toHaveText(prediction)
    expect(await page.locator('.recipe li').allTextContents()).toEqual(recipe)
    await expect(weight).toHaveText('12.0 g')
    await capture(page, id + '-mix-all')
    await put('#AD48E2', '1', 0.49, 0.49)
    await expect(await pick(0.49, 0.49)).toHaveText('#AD48E2')
  })
}
test('wheel, HSV controls, HEX and RGB channel validation and selected copy', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./')
  const code = page.locator('#hex')
  await code.fill('#22BBFF')
  await expect(page.getByLabel('B channel')).toHaveValue('255')
  await page.getByLabel('R channel').fill('256')
  await expect(code).toHaveAttribute('aria-invalid', 'true')
  await page.getByLabel('R channel').fill('255')
  await expect(code).toHaveValue('#FFBBFF')
  await code.fill('rgb(256, 0, 1)')
  await expect(code).toHaveAttribute('aria-invalid', 'true')
  await code.fill('rgb(15, 122, 180)')
  await code.blur()
  await expect(code).toHaveValue('#0F7AB4')
  await page.getByLabel('selected color format').selectOption('RGB')
  await page.getByRole('button', { name: 'Copy selected color' }).click()
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe('rgb(15, 122, 180)')
  const wheel = page.getByRole('slider', { name: 'Hue' })
  await wheel.click({ position: { x: 80, y: 5 } })
  await page.getByLabel('Brightness', { exact: true }).fill('70')
  await page.getByLabel('Saturation', { exact: true }).fill('0')
  await expect(code).toHaveValue('#B3B3B3')
  await expect(page.getByRole('button', { name: /^Recent #/ })).toHaveCount(0)
})

test('dragged dropper places measured drops along the traveled path', async ({ page }) => {
  await page.clock.install()
  await page.goto('./')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Reset').click()
  await button('Dropper').click()
  const canvas = page.locator('canvas')
  await page.evaluate(() => document.fonts.ready)
  const r = (await canvas.boundingBox())!
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)))
  const y = r.y + r.height * 0.48
  await page.mouse.move(r.x + r.width * 0.2, y)
  await page.mouse.down()
  for (const x of [0.35, 0.5, 0.65]) {
    await page.mouse.move(r.x + r.width * x, y)
    await page.clock.runFor(100)
  }
  await page.mouse.up()
  await page.clock.runFor(1400)
  await expect(page.locator('.weight')).toHaveText('0.4 g')
  await button('Color picker').click()
  for (const x of [0.2, 0.275, 0.35, 0.425, 0.5, 0.575, 0.65]) {
    await page.mouse.click(r.x + r.width * x, y)
    await expect(page.locator('.sampled code'), 'trail x=' + x).toHaveText('#F20B21')
  }
})
