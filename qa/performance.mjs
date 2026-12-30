// npm run preview, then node qa/performance.mjs after the playthrough has saved all stages.
import { chromium } from 'playwright'
import { readFile, writeFile } from 'node:fs/promises'
import { platform, release, cpus } from 'node:os'
const url = process.env.BASE || 'http://127.0.0.1:4274/'
const browser = await chromium.launch({ headless: true, channel: 'chromium' })
const rows = [],
  errors = []
const save = JSON.parse(await readFile('output/playwright/after-5.json', 'utf8'))
save.origins[0].origin = new URL(url).origin
let gpu
async function sample(width, height, dpr, touch, quality, id) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
    isMobile: touch,
    hasTouch: touch,
    storageState: save,
  })
  const page = await context.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text().slice(0, 250))
  })
  await page.goto(url)
  const click = (s) => page.locator('[data-do="' + s + '"]').click()
  await click('settings')
  await click('quality-' + quality)
  await click('back')
  await click('stages')
  const start = Date.now()
  await click('stage-' + id)
  await page.waitForSelector('.intro')
  const loadMs = Date.now() - start
  await click('skip')
  await page.waitForSelector('.playing')
  await page.waitForTimeout(2650)
  gpu = await page.evaluate(() => {
    const gl = document.getElementById('scene').getContext('webgl2')
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unknown'
  })
  // Measure wall-clock presentation intervals, independently of the simulation step.
  // Camera sweep and repeated actions keep animation, AI, VFX, HUD and input active.
  await page.mouse.move(width / 2, height / 2)
  await page.mouse.down({ button: 'right' })
  const metrics = await page.evaluate(async () => {
    const surface = document.getElementById('scene')
    const dims = () => surface.width + 'x' + surface.height
    const initial = dims(),
      times = []
    let last = await new Promise(requestAnimationFrame),
      begin = last,
      pulse = 0
    let prev = 0
    const period = 6500
    const key = (code, down) =>
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }))
    while (last - begin < period) {
      const now = await new Promise(requestAnimationFrame)
      times.push(now - last)
      last = now
      const elapsed = now - begin
      if (elapsed > pulse) {
        const code = ['KeyQ', 'Space', 'KeyJ', 'Space'][Math.round(pulse / 790) % 4]
        key(code, true)
        key(code, false)
        pulse += 790
      }
      const u = Math.sin(elapsed * 0.0012) * 85
      if (Math.abs(u - prev) > 1) {
        surface.dispatchEvent(
          new PointerEvent('pointermove', {
            pointerId: 1,
            pointerType: 'mouse',
            bubbles: true,
            movementX: Math.round(u - prev),
          }),
        )
        prev = u
      }
    }
    if (!document.querySelector('.playing')) throw Error('Playback interrupted')
    times.sort((a, b) => a - b)
    return {
      initial,
      final: dims(),
      ms: Math.round(last - begin),
      frames: times.length,
      fps: +((1000 * times.length) / (last - begin)).toFixed(1),
      medianMs: +times[Math.floor(times.length * 0.5)].toFixed(2),
      p95Ms: +times[Math.floor(times.length * 0.95)].toFixed(2),
      intervalsOver50: times.filter((t) => t > 50).length,
    }
  })
  await page.mouse.up({ button: 'right' })
  const row = { id, width, height, dpr, touch, quality, loadMs, ...metrics }
  rows.push(row)
  console.log(row)
  await context.close()
}
try {
  for (const [width, height, dpr, touch, quality, id] of [
    [1920, 1080, 1, false, 'high', 1],
    [1920, 1080, 1, false, 'medium', 1],
    [1920, 1080, 1, false, 'low', 1],
    [1920, 1080, 1, false, 'high', 5],
    [844, 390, 2, true, 'auto', 1],
    [844, 390, 2, true, 'auto', 5],
  ]) {
    await sample(width, height, dpr, touch, quality, id)
  }
} finally {
  const data = {
    os: platform() + ' ' + release(),
    cpu: cpus()[0].model,
    gpu,
    browser: browser.version(),
    url,
    rows,
    errors,
  }
  await writeFile('output/playwright/performance.json', JSON.stringify(data, null, 2))
  await browser.close()
  if (errors.length) {
    console.error(errors.slice(0, 4))
    process.exitCode = 1
  }
}
