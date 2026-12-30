import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const url = process.env.TOY_URL || 'http://127.0.0.1:4273/'
const dest = 'output/playwright'
await mkdir(dest, { recursive: true })
const path = (f) => dest + '/' + f
const browser = await chromium.launch({
  headless: true,
  channel: 'chromium',
  args: ['--enable-webgl', '--ignore-gpu-blocklist'],
})
const resume = Number(process.env.FROM || 1)
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  storageState: resume > 1 ? path('after-' + (resume - 1) + '.json') : undefined,
})
const page = await context.newPage()
const errors = [],
  events = [],
  controls = [],
  states = new Set()
const start = Date.now()
let session = {},
  level = resume
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error('Page exception', e)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(0, 500))
  }
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
})

function record(name, data = {}) {
  const event = { elapsedMs: Date.now() - start, stage: level, name, ...data }
  events.push(event)
  console.log(JSON.stringify(event))
}
async function snap(name) {
  if (['pause', 'selection', 'all-unlocked'].includes(name)) await page.waitForTimeout(350)
  await page.screenshot({ path: path(name + '.png'), timeout: 10000 })
}
async function get(next = false) {
  const value = await page.evaluate(async (wait) => {
    if (wait) await new Promise((r) => requestAnimationFrame(() => r()))
    let g = window.__toy
    if (typeof g === 'string') g = JSON.parse(g)
    return g && { screen: g.screen, id: g.id, sim: g.sim }
  }, next)
  if (!value) throw new Error('Game debug snapshot unavailable')
  session = value
  if (value.sim) states.add(value.sim.state)
  return value.sim
}
async function waitScreen(...screens) {
  await page.waitForFunction(
    (wanted) => {
      let s = window.__toy
      if (typeof s === 'string') s = JSON.parse(s)
      return s && (wanted.includes(s.screen) || s.screen === 'error')
    },
    screens,
    { timeout: 30000 },
  )
  const sim = await get()
  if (session.screen === 'error') throw Error(await page.locator('#reason').innerText())
  return sim
}

const held = new Set()
async function keys(...want) {
  const changed = [...held].some((k) => !want.includes(k)) || want.some((k) => !held.has(k))
  if (changed) controls.push([Date.now() - start, level, session.sim?.time, 'hold', want.join(' ')])
  for (const k of held)
    if (!want.includes(k)) {
      await page.keyboard.up(k)
      held.delete(k)
    }
  for (const k of want)
    if (!held.has(k)) {
      await page.keyboard.down(k)
      held.add(k)
    }
}
async function tap(k) {
  controls.push([Date.now() - start, level, session.sim?.time, 'tap', k])
  await page.keyboard.press(k)
}
async function tick(seconds = 0.12) {
  let s = await get()
  const t = s?.time || 0
  while (session.screen === 'playing' && s?.status === 'playing' && s.time < t + seconds) s = await get(true)
  return s
}
const click = (id) => page.locator('[data-do="' + id + '"]').click({ timeout: 10000 })
const coords = (s) => s.p.map((p) => +p.toFixed(2))
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])
const stateSummary = (s) => ({
  p: coords(s),
  hp: s.hp,
  cells: s.collected,
  activated: s.activated,
  solved: s.solved,
  enemy: s.foes.map((f) => f.hp),
  state: s.state,
  time: +s.time.toFixed(2),
})
async function note(name) {
  const s = await get()
  record(name, s ? stateSummary(s) : {})
}
async function saveResult(success) {
  await writeFile(
    path('playthrough' + (resume > 1 ? '-' + resume : '') + '.json'),
    JSON.stringify(
      {
        success,
        url,
        viewport: page.viewportSize(),
        browser: browser.version(),
        resume,
        events,
        observedStates: [...states],
        errors,
        controls,
      },
      null,
      2,
    ),
  )
}
async function go(x, z, opt = {}) {
  let s = await get(),
    t = s.time,
    lastPulse = -1,
    lastProgress = t,
    lastPos = s.p
  let double = false
  const {
    alt,
    fly = 0,
    slow = false,
    radius = 0.34,
    press = [],
    cell,
    combat = false,
    until = () => false,
    timeout = 7,
  } = opt
  if (opt.jump) await tap('Space')
  while (s.status === 'playing' && session.screen === 'playing') {
    const dt = s.time - t,
      dx = x - s.p[0],
      dz = z - s.p[2],
      d = Math.hypot(dx, dz)
    const known = cell != null && s.collected[cell]
    if (
      known ||
      until(s) ||
      (d < radius && cell == null && (alt == null || Math.abs(s.p[1] - alt) < 0.16) && !opt.wait)
    )
      break
    if (dt > timeout)
      throw Error(
        'Navigation blocked ' +
          JSON.stringify({ x, z, ...stateSummary(s), objective: s.objective, cube: s.cube, foes: s.foes }),
      )
    const inputs = [...press]
    if (dt < fly) inputs.push('f')
    if (opt.double && !double && dt > 0.27) {
      double = true
      await tap('Space')
    }
    if (combat && s.time - lastPulse > 0.39 && s.state !== 'hit' && s.state !== 'climbing') {
      await tap('j')
      lastPulse = s.time
    }
    if (dist(s.p, lastPos) > 0.24) {
      lastPos = s.p
      lastProgress = s.time
    }
    if (
      s.time - lastProgress > 0.52 &&
      s.fuel > 0.15 &&
      d > 0.46 &&
      !['climbing', 'grabbing'].includes(s.state) &&
      !press.includes('e')
    ) {
      inputs.push('f')
      if (s.time - lastProgress > 0.8) lastProgress = s.time
    }
    const dead = d < 0.55 ? 0.18 : 0.27
    if (d > 0.16) {
      if (Math.abs(dx) > dead) inputs.push(dx > 0 ? 'd' : 'a')
      if (Math.abs(dz) > dead) inputs.push(dz > 0 ? 's' : 'w')
    }
    if (slow || d < 0.68) inputs.push('ControlLeft')
    await keys(...inputs)
    s = await get(true)
  }
  await keys()
  if (session.screen === 'playing' && s.status === 'playing') s = await tick(0.1)
  record('to ' + x + ',' + z, stateSummary(s))
  return s
}
async function fight(kind) {
  let s = await get(),
    f = s.foes.find((e) => e.kind === kind && e.hp > 0)
  const i = s.foes.indexOf(f)
  const t = s.time
  let shot = false
  while (f && s.status === 'playing' && s.time - t < 15) {
    if (dist(s.p, f.p) > 2.65 || Math.abs(s.p[1] - f.p[1]) > 2.4) {
      await go(f.p[0], f.p[2], {
        until: (g) => g.foes.some((e) => e.kind === kind && e.hp > 0 && dist(g.p, e.p) < 2.55),
        combat: true,
        radius: 1.6,
        timeout: 3,
      })
    }
    await tap('j')
    if (!shot) {
      await tick(0.14)
      if (kind !== 'enemy' || level === 2) await snap('combat-' + level)
      shot = true
    }
    s = await tick(0.4)
    f = s.foes[i]?.hp > 0 ? s.foes[i] : undefined
  }
  assert(!f, 'enemy remains ' + JSON.stringify(f))
  record('defeated ' + kind, stateSummary(s))
}
async function enter() {
  await waitScreen('intro', 'playing')
  if (session.screen === 'intro') {
    await page.waitForTimeout(level === 1 ? 1450 : 600)
    await snap('intro-' + level)
    if (level === 1) await snap('alino-close')
    await click('skip')
  }
  await waitScreen('playing')
  await tick(0.64)
  await snap('stage-' + level)
  await note('stage start')
}
async function finish() {
  await keys()
  if (level === 5) {
    await waitScreen('finale')
    await page.waitForTimeout(1450)
    await snap('rescue')
    await waitScreen('ending')
    await page.waitForTimeout(300)
    await snap('ending')
  } else {
    await waitScreen('victory')
    await page.waitForTimeout(300)
    await snap('victory-' + level)
  }
  await context.storageState({ path: path('after-' + level + '.json') })
  record(level === 5 ? 'ending' : 'victory')
}
async function one() {
  await tap('Escape')
  await waitScreen('paused')
  const paused = (await get()).time
  await page.waitForTimeout(200)
  assert.equal((await get()).time, paused)
  await snap('pause')
  await click('resume')
  await waitScreen('playing')
  // Walk directly into the closed door behind spawn. Reverse and dash back.
  await keys('s')
  const wall = await tick(1.9)
  await keys()
  assert(wall.p[2] > 13 && wall.p[2] < 13.5, 'door collision out of bounds')
  record('door collision', stateSummary(wall))
  await keys('w')
  await tap('ShiftLeft')
  const dash = await tick(0.075)
  await keys()
  assert(dash.state === 'dodge' || states.has('dodge'), 'dodge state')
  await go(0, 6)
  await go(-1.3, 2.1, { cell: 0 })
  assert(states.has('climbing') || states.has('grabbing'), 'books ledge not detected')
  await tick(0.22)
  await go(-0.5, -1.5, { jump: true, double: true, cell: 1 })
  await tick(0.55)
  await note('checkpoint 2')
  const current = await get()
  assert(current.collected[0] && current.collected[1])
  await snap('checkpoint')
  await page.reload()
  await waitScreen('menu')
  await click('start')
  await waitScreen('intro', 'playing')
  if (session.screen === 'intro') await click('skip')
  const restored = await waitScreen('playing')
  assert(restored.collected[0] && restored.collected[1] && dist(restored.p, [-0.5, 2.2, -1.5]) < 0.2)
  await note('restored after page reload')
  await go(2.5, -5.8, { jump: true, fly: 0.64, cell: 2 })
  await tick(0.45)
  await snap('bed')
  await go(-1, -10.65, { alt: 0 })
  await tap('q')
  await tick(0.2)
}
async function two() {
  if (resume === 1) {
    await waitScreen('lost')
    await page.waitForTimeout(300)
    await snap('game-over')
    await click('retry')
    await waitScreen('playing')
    const s = await tick(0.12)
    assert.equal(s.hp, s.maxHp)
    record('game over and respawn', stateSummary(s))
  }
  await fight('enemy')
  await go(0, 2, { jump: true, fly: 0.29, cell: 0 })
  await go(1.25, -3.7, { jump: true, fly: 0.31, cell: 1 })
  await go(-1.85, -8.7, { jump: true, fly: 0.62, cell: 2 })
  await fight('enemy')
  await go(2.5, -11.85)
}
async function three() {
  await go(0, 2.7, { jump: true, fly: 0.38, cell: 0 })
  await go(1.39, -1.95, { jump: true, fly: 0.45, cell: 1 })
  await fight('enemy')
  await go(-1.17, -5.95, { jump: true, cell: 2 })
  await go(-1.65, -9.1, { alt: 0 })
  await keys('e')
  await tick(0.24)
  await snap('magnet')
  await go(0.81, -9.07, { press: ['e'], until: (g) => g.solved, wait: true })
  assert((await get()).solved)
  await snap('plate')
  await go(0.15, -12.16)
}
async function four() {
  await go(0, 2.59, { jump: true, cell: 0 })
  await go(-1.46, -1.18, { jump: true, fly: 0.86, cell: 1 })
  await tap('j')
  await tick(0.41)
  await go(2.23, -3.34, { jump: true, cell: 2 })
  await tap('j')
  await tick(0.36)
  const s = await get()
  if (!s.activated[1]) {
    await go(3.56, -3.4)
    await tap('j')
    await tick(0.45)
  }
  assert((await get()).solved)
  await snap('switches')
  await go(0.6, -7.8, { radius: 1.2 })
  await fight('mini')
  await go(-2.9, -10.41, { radius: 0.78 })
}
async function five() {
  await go(-0.84, 2.98, { jump: true, cell: 0 })
  await go(-2.6, 1.52, { jump: true, fly: 0.37, alt: 2.44 })
  await tick(0.76)
  await go(-2.72, -2.17, { jump: true, fly: 0.96, cell: 1 })
  await tick(0.35)
  await snap('treehouse')
  await go(3.97, -5.89, { jump: true, cell: 2 })
  await fight('boss')
  await fight('enemy')
  await go(3.76, -14.1)
}
try {
  await page.goto(url)
  await waitScreen('menu')
  await page.waitForTimeout(850)
  await snap('main-menu')
  if (resume === 1) {
    await click('stages')
    await waitScreen('stages')
    assert.equal(await page.locator('.stage:disabled').count(), 4)
    await snap('selection')
    await click('back')
    await click('start')
  } else {
    await click('stages')
    await click('stage-' + resume)
  }
  for (level = resume; level <= 5; level++) {
    await enter()
    await [one, two, three, four, five][level - 1]()
    await finish()
    if (level < 5) await click('next')
  }
  level = 5
  await click('menu')
  await waitScreen('menu')
  await click('stages')
  await waitScreen('stages')
  assert.equal(await page.locator('.stage:disabled').count(), 0)
  await snap('all-unlocked')
  await click('stage-1')
  await waitScreen('intro', 'playing')
  record('replay available')
  assert.deepEqual(errors, [])
  await saveResult(true)
} catch (e) {
  console.error(e)
  record('failure', {
    reason: String(e),
    screen: session.screen,
    last: session.sim ? stateSummary(session.sim) : {},
  })
  await snap('failure-' + level).catch(() => {})
  await saveResult(false)
  process.exitCode = 1
} finally {
  await browser.close()
}
