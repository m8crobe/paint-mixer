import { chromium, expect } from '@playwright/test'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
const [revision = 'after', root = process.cwd()] = process.argv.slice(2)
if (!['before', 'after'].includes(revision)) throw Error('Choose before or after')
const evidence = 'docs/evidence/color-studio/' + revision + '/profile'
await mkdir(evidence, { recursive: true })
const server = await createServer({
  root,
  server: { host: '127.0.0.1', port: 4174, strictPort: true },
  logLevel: 'error',
})
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.PAINT_CHROMIUM || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 1,
  })
  const base = 'http://127.0.0.1:4174'
  for (const engine of ['webgl', 'canvas']) {
    await page.goto(base)
    const lab = page.getByRole('button', { name: 'Render lab', exact: true })
    if (!(await page.getByRole('button', { name: 'Canvas 2D', exact: true }).isVisible()))
      await lab.click()
    await page
      .getByRole('button', { name: engine === 'webgl' ? 'WebGL' : 'Canvas 2D', exact: true })
      .click()
    if (await page.locator('dialog').isVisible()) await page.keyboard.press('Escape')
    const canvas = page.locator('canvas')
    await page.evaluate(() => document.fonts.ready)
    if (revision === 'after') await expect(canvas).toHaveAttribute('data-flow', 'settled')
    if (engine === 'webgl')
      await page.screenshot({ path: evidence + '/workspace.png', fullPage: true })
    const r = await canvas.boundingBox()
    const points = [
      [0.32, 0.58],
      [0.46, 0.5],
      [0.59, 0.4],
      [0.65, 0.5],
      [0.54, 0.58],
      [0.4, 0.56],
    ]
    await page.mouse.move(r.x + r.width * points[0][0], r.y + r.height * points[0][1])
    await page.mouse.down()
    for (const [x, y] of points.slice(1))
      await page.mouse.move(r.x + r.width * x, r.y + r.height * y, { steps: 9 })
    await page.mouse.up()
    if (revision === 'after') await expect(canvas).toHaveAttribute('data-flow', 'settled')
    await canvas.screenshot({ path: evidence + '/' + engine + '-stroke.png' })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await page.locator('canvas').waitFor()
  if (revision === 'after')
    await expect(page.locator('canvas')).toHaveAttribute('data-flow', 'settled')
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: evidence + '/mobile.png', fullPage: true })
  // Run in a separate empty page to avoid interference from the interactive surface.
  await page.goto(base + '/index.html')
  if (revision === 'after')
    await expect(page.locator('canvas')).toHaveAttribute('data-flow', 'settled')
  await page.evaluate(() => document.body.replaceChildren())
  const result = await page.evaluate(async () => {
    const { Field, W, H } = await import('/src/graphics/field.ts')
    const { canvasRenderer } = await import('/src/graphics/canvas.ts')
    const { webglRenderer } = await import('/src/graphics/webgl.ts')
    const samples = { canvas: [], webgl: [] },
      stats = {}
    let device = ''
    for (const mode of ['canvas', 'webgl', 'webgl', 'canvas', 'canvas', 'webgl']) {
      const f = new Field()
      f.deposit(0.65 * W, 0.48 * H, '#D62F3B', 16)
      f.deposit(0.51 * W, 0.48 * H, '#008FCB', 9)
      while (f.moving) f.advance()
      const c = document.createElement('canvas')
      c.width = W
      c.height = H
      document.body.append(c)
      const render = (mode === 'canvas' ? canvasRenderer : webglRenderer)(c, f)
      const gl = mode === 'webgl' ? c.getContext('webgl2') : null,
        ctx = mode === 'canvas' ? c.getContext('2d') : null
      const info = gl?.getExtension('WEBGL_debug_renderer_info')
      if (info) device = gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
      const pixel = new Uint8Array(4)
      for (let n = -8; n < 40; n++) {
        const phase = (n + 8) * 0.14,
          x = W * 0.57 + Math.sin(phase) * 50,
          y = H * 0.5 + Math.cos(phase) * 31
        const start = performance.now()
        f.stroke(x, y, Math.cos(phase) * 7, -Math.sin(phase) * 4, mode === 'webgl')
        if (f.moving) f.advance()
        render.draw()
        if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        if (ctx) ctx.getImageData(0, 0, 1, 1)
        if (n >= 0) samples[mode].push(performance.now() - start)
      }
      render.dispose()
      c.remove()
    }
    for (const mode of Object.keys(samples)) {
      const sorted = [...samples[mode]].sort((a, b) => a - b)
      const at = (p) => +sorted[Math.ceil(sorted.length * p) - 1].toFixed(2)
      stats[mode] = { samples: sorted.length, p50_ms: at(0.5), p95_ms: at(0.95) }
    }
    return { grid: [W, H], device, stats, raw_ms: samples }
  })
  result.chromium = browser.version()
  result.revision = revision
  result.workload =
    '16 g red + 9 g cyan; stroke, active film step if present, draw and 1 px synchronous readback'
  await writeFile(evidence + '/benchmark.json', JSON.stringify(result, null, 2) + '\n')
  console.log(result.stats, result.device)
} finally {
  await browser?.close()
  await server.close()
}
