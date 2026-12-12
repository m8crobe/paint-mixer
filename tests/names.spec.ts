import { test, expect } from '@playwright/test'

test('local names agree across input, saved and recent paint, selection, sampling and Mix all', async ({
  page,
}) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const hex = page.locator('#hex'),
    heading = page.locator('.selected-color h3'),
    canvas = page.locator('canvas')
  const requests: string[] = []
  page.on('request', (req) => {
    if (['fetch', 'xhr'].includes(req.resourceType())) requests.push(req.url())
  })
  await page.goto('./')
  await expect(page.locator('.result-data h3')).toHaveText('Tetsu-Kon Blue', { timeout: 12000 })
  await hex.fill('#E1DBA0')
  await expect(heading).toHaveText('Russet Green')
  await page.locator('.library .similar summary').click()
  await expect(page.locator('.library .similar-hex')).toHaveText(['#DAD79B', '#E5DA9F', '#E4D99F'])
  await expect(page.locator('.library .similar div i').first()).toHaveCSS(
    'background-color',
    'rgb(218, 215, 155)',
  )
  if (process.env.PAINT_NAME_CAPTURE) {
    await expect(canvas).toHaveAttribute('data-flow', 'settled')
    await page.mouse.move(0, 0)
    await page.screenshot({ fullPage: true, path: 'docs/evidence/color-names.png' })
  }
  await button('Save custom pigment').click()
  await hex.fill('rgb(226, 218, 161)')
  await expect(heading).toHaveText('Russet Green')
  await expect(page.locator('.library .similar-hex')).toHaveText(['#E4D99F', '#E5DA9F', '#E7DDA7'])
  await button('Reset').click()
  await button('Paint').click()
  await canvas.click()
  await expect(page.locator('.recipe li')).toContainText('Russet Green')
  await expect(page.locator('.result-data h3')).toHaveText('Russet Green')
  await button('Color picker').click()
  await canvas.click()
  await expect(page.locator('.sample-tip')).toHaveText('Russet Green')
  await expect(page.locator('.sampled strong')).toHaveText('Russet Green')
  await page.locator('.sampled summary').click()
  await expect(page.locator('.sampled .similar-hex')).toHaveText(['#E4D99F', '#E5DA9F', '#E7DDA7'])
  await page.locator('.wheel').press('ArrowRight')
  await expect(hex).not.toHaveValue('#E2DAA1')
  await button('Saved #E1DBA0').click()
  await expect(hex).toHaveValue('#E1DBA0')
  await button('Recent #E2DAA1').click()
  await expect(hex).toHaveValue('#E2DAA1')
  await expect(heading).toHaveText('Russet Green')
  await button('Paint').click()
  await hex.fill('#00FFFF')
  await canvas.click()
  await button('Mix all').click()
  await expect(canvas).toHaveAttribute('data-flow', 'settled', { timeout: 12000 })
  await button('Color picker').click()
  await canvas.click()
  await expect(page.locator('.sampled strong')).toHaveText(
    (await page.locator('.result-data h3').innerText()).trim(),
  )
  await expect(page.locator('.sampled code')).toHaveText(
    await page.locator('.result-swatch span').innerText(),
  )
  expect(requests).toEqual([new URL('color-names-3fbb7b5.txt', page.url()).href])
})

test('the built-in names and mixing still work without the data file', async ({ page }) => {
  await page.route('**/color-names-*.txt', (route) => route.abort())
  const failed = page.waitForEvent('requestfailed', (req) => req.url().includes('color-names-'))
  await page.goto('./')
  await failed
  await page.locator('#hex').fill('#E2DAA1')
  await expect(page.locator('.selected-color h3')).toHaveText('Naples yellow')
  await expect(page.locator('.similar')).toHaveCount(0)
  await page.getByRole('button', { name: 'Mix all', exact: true }).click()
  await expect(page.locator('.result-swatch span')).toHaveText('#1C1B4E')
  await expect(page.locator('.result-data h3')).toHaveText('Navy')
})

test('long original names and translated detail labels fit narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('./')
  await page.locator('#hex').fill('#FFFF69')
  await expect(page.locator('.selected-color h3')).toHaveText(
    'Supercalifragilisticexpialidocious',
    { timeout: 12000 },
  )
  await page.getByRole('button', { name: 'Reset', exact: true }).click()
  await page.getByRole('button', { name: 'Paint', exact: true }).click()
  await page.locator('canvas').click()
  await page.getByRole('button', { name: 'Color picker', exact: true }).click()
  await page.locator('canvas').click()
  for (const loc of await page.locator('.similar summary').all()) await loc.click()
  for (const [lang, label] of [
    ['ko', '유사 색상'],
    ['ja', '近い色'],
    ['en', 'Similar colors'],
  ]) {
    await page.locator('.language select').selectOption(lang)
    await expect(page.locator('.similar summary')).toHaveText([label, label, label])
    await expect(page.locator('.sampled strong')).toHaveText('Supercalifragilisticexpialidocious')
    expect(
      await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('.panel,.similar,.recipe')].every(
          (n) => n.scrollWidth <= n.clientWidth + 1,
        ),
      ),
    ).toBe(true)
  }
})
