// Run from the workspace root against the Vite development server.
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'

const url = process.env.GAME_URL || 'http://127.0.0.1:4273/'
const out = 'output/playwright/controls'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chromium', headless: true })
const errors = []
const snap = (page, name) => page.screenshot({ path: out + '/' + name + '.png', animations: 'disabled' })
const mode = (page, screen) => page.waitForFunction((s) => window.__toy?.screen === s, screen)
const state = (page) => page.evaluate(() => window.__toy?.sim)
const frame = (page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
async function listen(page) {
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text())
      errors.push(m.text())
    }
  })
  await page.goto(url)
  await mode(page, 'menu')
  await page.evaluate(() => document.fonts.ready)
}

async function phone() {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  })
  const page = await context.newPage()
  await listen(page)
  const cdp = await context.newCDPSession(page)
  const touch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const coord = async (selector, id = 1) => {
    const { x, y, width, height } = await page.locator(selector).boundingBox()
    return { id, x: Math.round(x + width / 2), y: Math.round(y + height / 2) }
  }
  const tap = (selector) => page.locator(selector).tap()
  const mark = () => page.locator('#waypoint').evaluate((e) => parseFloat(e.style.left))
  await snap(page, 'mobile-menu')
  await tap('[data-do="settings"]')
  await tap('[data-do="quality-low"]')
  await tap('[data-do="back"]')
  await tap('[data-do="start"]')
  await mode(page, 'intro')
  await snap(page, 'mobile-intro')
  await tap('[data-do="skip"]')
  await mode(page, 'playing')
  await page.waitForFunction(() => window.__toy.sim.time > 0.65)
  await snap(page, 'mobile-hud')
  const origin = await state(page)
  const before = await mark()
  await touch('touchStart', { id: 1, x: 505, y: 146 })
  for (let x = 525; x <= 625; x += 20) await touch('touchMove', { id: 1, x, y: 146 })
  await touch('touchEnd')
  await frame(page)
  const after = await mark()
  console.log('touch camera, waypoint x before/after', before, after)
  await snap(page, 'mobile-orbit')
  await touch('touchStart', { id: 1, x: 625, y: 146 })
  for (let x = 605; x >= 505; x -= 20) await touch('touchMove', { id: 1, x, y: 146 })
  await touch('touchEnd')
  const stick = await coord('#stick'),
    jump = await coord('[data-key="Space"]', 2)
  await touch('touchStart', stick)
  stick.y -= 33
  await touch('touchMove', stick)
  await touch('touchStart', stick, jump)
  await page.waitForFunction(() => window.__toy.sim.p[1] > 0.35)
  const moved = await state(page)
  await touch('touchEnd')
  console.log('touch jump', origin.p, moved.p)
  assert(moved.p[2] < origin.p[2] - 0.06)
  await page.waitForFunction(() => window.__toy.sim.state === 'idle')
  await tap('[data-key="KeyQ"]')
  await page.waitForFunction(() => window.__toy.sim.scanTime > 0)
  await tap('[data-key="KeyJ"]')
  await page.waitForFunction(() => window.__toy.sim.state === 'attack')
  await tap('[data-key="ShiftLeft"]')
  await page.waitForFunction(() => window.__toy.sim.state === 'dodge')
  await page.waitForFunction(() => window.__toy.sim.state === 'idle')
  await touch('touchStart', await coord('[data-key="KeyF"]'))
  await page.waitForFunction(() => window.__toy.sim.fuel < 0.75)
  await touch('touchEnd')
  console.log('touch jet fuel', (await state(page)).fuel)
  await tap('[data-do="pause"]')
  await mode(page, 'paused')
  await snap(page, 'mobile-pause')
  const paused = await state(page)
  await frame(page)
  assert.equal((await state(page)).time, paused.time)
  await tap('[data-do="resume"]')
  await mode(page, 'playing')
  await page.waitForFunction(() => window.__toy.sim.state === 'idle')
  for (const [width, height] of [
    [390, 844],
    [640, 360],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height })
    await frame(page)
    await snap(page, 'touch-' + width + 'x' + height)
    const outOfBounds = await page.locator('#ui button').evaluateAll((elements) =>
      elements
        .filter((el) => {
          const { left, right, top, bottom } = el.getBoundingClientRect()
          return left < 0 || top < 0 || right > innerWidth || bottom > innerHeight
        })
        .map((el) => el.ariaLabel),
    )
    assert.deepEqual(outOfBounds, [])
  }
  assert(Math.abs(after - before) > 30, 'Gesture did not rotate view')
  await context.close()
}

async function pad() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  await context.addInitScript(() => {
    const gamepad = {
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
      axes: [0, 0, 0, 0],
      mapping: 'standard',
      connected: true,
      index: 0,
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [gamepad, null, null, null] })
  })
  const page = await context.newPage()
  await listen(page)
  const press = async (index) => {
    await page.evaluate((i) => (navigator.getGamepads()[0].buttons[i].pressed = true), index)
    await frame(page)
    await page.evaluate((i) => (navigator.getGamepads()[0].buttons[i].pressed = false), index)
    await frame(page)
  }
  const axis = (i, value) =>
    page.evaluate(([i, value]) => (navigator.getGamepads()[0].axes[i] = value), [i, value])
  await press(13)
  await press(13)
  await press(0)
  await mode(page, 'stages')
  await press(1)
  await mode(page, 'menu')
  await press(0)
  await mode(page, 'intro')
  await press(0)
  await mode(page, 'playing')
  await page.waitForFunction(() => window.__toy.sim.time > 0.65)
  await snap(page, 'gamepad-hud')
  const origin = await state(page)
  await axis(1, -1)
  await page.waitForFunction((z) => window.__toy.sim.p[2] < z - 0.3, origin.p[2])
  await press(0)
  await axis(1, 0)
  await page.waitForFunction(() => window.__toy.sim.p[1] > 0.36)
  console.log('pad move and jump', origin.p, (await state(page)).p)
  await press(3)
  await page.waitForFunction(() => window.__toy.sim.scanTime > 0)
  await press(2)
  await page.waitForFunction(() => window.__toy.sim.state === 'attack')
  await press(9)
  await mode(page, 'paused')
  await press(9)
  await mode(page, 'playing')
  await context.close()
}

try {
  console.log('Chromium', browser.version())
  for (const test of [phone, pad]) {
    try {
      await test()
      console.log(test.name, 'ok')
    } catch (e) {
      console.error(e)
      errors.push(e.message)
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
