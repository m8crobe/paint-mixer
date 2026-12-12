// Render a fixed input sequence, with no dependency on the host's animation clock.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const [output, root = process.cwd(), rounds = '2'] = process.argv.slice(2)
if (!output) throw Error('Pass an output directory, optional source root and round count')
await mkdir(output, { recursive: true })
const server = await createServer({
  root,
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  server: { host: '127.0.0.1', port: 4175, strictPort: true, hmr: false },
  logLevel: 'error',
})
await server.listen()
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.PAINT_CHROMIUM || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage()
  await page.route('**/profile', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<body></body>' }),
  )
  await page.goto('http://127.0.0.1:4175/profile')
  const report = { chromium: browser.version(), raw: {}, stats: {} }
  for (let round = 0; round < Number(rounds); round++) {
    for (const mode of round % 2 === 0 ? ['webgl', 'canvas'] : ['canvas', 'webgl']) {
      const { samples, shots, device, masses } = await page.evaluate(
        async ({ mode, round }) => {
          const { Field, W, H } = await import('/src/graphics/field.ts')
          const { TubeStroke } = await import('/src/tube.ts')
          const { canvasRenderer } = await import('/src/graphics/canvas.ts')
          const { webglRenderer } = await import('/src/graphics/webgl.ts')
          const c = document.createElement('canvas')
          c.width = W
          c.height = H
          document.body.append(c)
          const f = new Field()
          f.seed()
          const render = (mode === 'webgl' ? webglRenderer : canvasRenderer)(c, f)
          const gl = mode === 'webgl' ? c.getContext('webgl2') : null
          const ctx = mode === 'canvas' ? c.getContext('2d') : null
          const pixel = new Uint8Array(4)
          const info = gl?.getExtension('WEBGL_debug_renderer_info')
          const device = info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)
          const samples = {},
            shots = {}
          const capture = (name) => {
            if (!round) shots[name] = c.toDataURL().split(',')[1]
          }
          const frame = (name, act) => {
            const start = performance.now()
            act()
            const input = performance.now()
            if (f.moving) f.advance()
            const step = performance.now()
            render.draw()
            if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
            else ctx.getImageData(0, 0, 1, 1)
            const end = performance.now()
            if (name)
              (samples[name] ??= []).push(
                [input - start, step - input, end - step, end - start].map((n) => +n.toFixed(2)),
              )
          }
          const idle = () => {}
          for (let i = 0; i < 26; i++) frame(i >= 6 ? 'settle' : null, idle)
          capture('sample')
          const pos = (i) => [340 + 108 * Math.sin(i * 0.129), 195 + 46 * Math.sin(0.258 * i)]
          for (let i = 1; i <= 48; i++) {
            const [x, y] = pos(i),
              [prevX, prevY] = pos(i - 1)
            frame(i > 6 ? 'stroke' : null, () =>
              f.stroke(x, y, x - prevX, y - prevY, mode === 'webgl'),
            )
          }
          capture('stir')
          while (f.moving) f.advance()
          render.draw()
          const tube = new TubeStroke({ x: 145, y: 115 }, (x, y, g) =>
            f.deposit(x, y, '#F20B21', g),
          )
          for (let i = 0; i <= 36; i++) {
            frame(i > 4 ? 'tube' : null, () =>
              tube.update(i * 33, 145 + 10 * i, 115 + 38 * Math.sin(0.22 * i)),
            )
          }
          tube.finish()
          while (f.moving) f.advance()
          render.draw()
          capture('tube')
          f.mixAll()
          for (let i = 0; i < 22; i++) frame('mixAll', idle)
          capture('uniform')
          const masses = f.pigmentMasses()
          render.dispose()
          c.remove()
          return { samples, shots, device, masses }
        },
        { mode, round },
      )
      if (device) report.device = device
      for (const [name, base64] of Object.entries(shots))
        await writeFile(output + '/' + mode + '-' + name + '.png', Buffer.from(base64, 'base64'))
      for (const [name, rows] of Object.entries(samples)) {
        const key = mode + '-' + name
        const data = (report.raw[key] ??= [])
        data.push(...rows)
        const at = (col, p = 0.5) =>
          data.map((a) => a[col]).sort((a, b) => a - b)[Math.ceil(data.length * p) - 1]
        report.stats[key] = {
          n: data.length,
          input: at(0),
          step: at(1),
          draw: at(2),
          median: at(3),
          p95: at(3, 0.95),
        }
      }
      report[mode + 'Masses'] = masses
    }
  }
  console.table(report.stats)
  await writeFile(output + '/profile.json', JSON.stringify(report) + '\n')
} finally {
  await browser?.close()
  await server.close()
}
