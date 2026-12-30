import { Input } from './input'
import { Sound } from './audio'
import { Interface, type Screen } from './ui'
import { load, store, type Quality } from './profile'
import type { Cinema } from './cinema'
import type { Session } from './session'
import type { Fx } from './contracts'

const prefs = load()
const sound = new Sound()
const input = new Input(key)
const ui = new Interface(prefs, action)
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!
let cinema: Cinema | undefined
let run: Session | undefined
let id = 1,
  time = 0,
  line = 0,
  after = 0
let origin: Screen = 'menu',
  last = 0,
  persisted = true
let previousQuality = prefs.quality

function sync() {
  sound.set(prefs.volume, prefs.effects, prefs.mute)
  persisted = store(prefs)
}
function show(mode: Screen) {
  if (ui.screen === 'playing' && mode !== 'playing') save()
  time = 0
  line = 0
  after = 0
  input.reset()
  input.playing = mode === 'playing'
  ui.show(mode, id, 0, !run)
  if (mode === 'playing' && !persisted) ui.toast('Penyimpanan browser tidak tersedia')
}
function save() {
  if (!run || run.sim.status !== 'playing') return
  prefs.active = id
  prefs.saves[id] = run.sim.save()
  persisted = store(prefs)
}
function release() {
  run?.dispose()
  run = undefined
}
function menu() {
  save()
  release()
  origin = 'menu'
  show('menu')
}
function fail(error: unknown) {
  console.error(error)
  release()
  show('error')
  document.getElementById('reason')!.textContent = 'Periksa koneksi dan dukungan WebGL 2, lalu coba lagi.'
}
async function start(stage: number, resume = false) {
  if (stage > prefs.unlocked || stage < 1 || stage > 5) return
  release()
  id = stage
  input.reset(true)
  show('loading')
  const progress = (n: number) => {
    document.getElementById('progress')!.style.width = n + '%'
  }
  try {
    const [{ Cinema }, { Session }] = await Promise.all([import('./cinema'), import('./session')])
    progress(28)
    cinema ??= new Cinema(canvas)
    const saved = resume ? prefs.saves[id] : undefined
    run = await Session.load(cinema, id, saved, prefs.quality, progress)
    run.draw(0, input, saved ? 'playing' : 'intro', 0)
    progress(100)
    await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    show(saved ? 'playing' : 'intro')
    save()
    last = performance.now()
  } catch (err) {
    fail(err)
  }
}

function action(name: string, val?: number) {
  const mode = ui.screen
  if (mode === 'loading') return
  sound.unlock()
  if (!['effects', 'volume', 'audio'].includes(name)) sound.play('click')
  if (name.startsWith('stage-')) {
    void start(Number(name.slice(6)))
    return
  }
  if (name.startsWith('quality-')) {
    prefs.quality = name.slice(8) as Quality
    sync()
    ui.show('settings', id, 0, !run)
    return
  }
  switch (name) {
    case 'start':
      void start(prefs.active || 1, true)
      break
    case 'next':
      void start(id + 1)
      break
    case 'pause':
      if (run?.sim.status === 'playing') show('paused')
      break
    case 'resume':
      show('playing')
      break
    case 'retry':
      run?.respawn()
      input.reset(true)
      show('playing')
      save()
      break
    case 'skip':
      show(mode === 'intro' ? 'playing' : 'ending')
      break
    case 'back':
      if (mode === 'paused') show('playing')
      else if (origin === 'paused' && run) {
        if (previousQuality !== prefs.quality) cinema!.setup(run.stage, prefs.quality)
        show('paused')
      } else menu()
      break
    case 'settings':
    case 'help':
    case 'stages':
      origin = mode === 'paused' ? 'paused' : 'menu'
      previousQuality = prefs.quality
      show(name)
      break
    case 'menu':
      menu()
      break
    case 'volume':
    case 'effects':
      prefs[name] = val!
      prefs.mute = false
      sync()
      if (name === 'effects') sound.play('click')
      break
    case 'audio':
      prefs.mute = !prefs.mute
      sync()
      sound.play('click')
      ui.show(mode, id, line, !run)
      break
    case 'fullscreen':
      try {
        const p = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        void p.catch(() => ui.toast('Layar penuh tidak tersedia'))
      } catch {
        ui.toast('Layar penuh tidak tersedia')
      }
      break
  }
}
function key(k: string) {
  if (ui.screen === 'loading') return
  if (k === 'Escape') {
    if (ui.screen === 'playing') action('pause')
    else if (['intro', 'finale'].includes(ui.screen)) action('skip')
    else if (['paused', 'settings', 'help', 'stages'].includes(ui.screen)) action('back')
    else if (ui.screen !== 'menu') action('menu')
  } else if (k === 'Enter' || k === 'Space') ui.confirm()
  else if (k.startsWith('Arrow') && !(document.activeElement instanceof HTMLInputElement)) {
    ui.navigate(k === 'ArrowUp' || k === 'ArrowLeft' ? -1 : 1)
  }
}
function feedback(e: Fx) {
  sound.play(e.kind)
  if (e.kind === 'hit') document.getElementById('hurt')?.animate([{ opacity: 1 }, { opacity: 0 }], 400)
  if (e.kind === 'checkpoint') ui.toast('Checkpoint tersimpan')
  if (e.kind === 'switch')
    ui.toast(id === 1 ? 'Jejak Antie ditemukan' : id === 3 ? 'Kunci magnet terbuka' : 'Sakelar aktif')
  if (['pickup', 'checkpoint', 'switch', 'enemyHit'].includes(e.kind)) save()
  if (e.kind === 'win') {
    if (!prefs.complete.includes(id)) prefs.complete.push(id)
    prefs.unlocked = Math.max(prefs.unlocked, Math.min(5, id + 1))
    delete prefs.saves[id]
    prefs.active = id === 5 ? 0 : id + 1
    sync()
  }
}
function tick(dt: number) {
  input.gamepad(dt)
  const mode = ui.screen
  if (!run || !['playing', 'intro', 'finale'].includes(mode)) return
  time += dt
  if (mode === 'playing') {
    if (run.sim.status === 'playing') run.events(dt, input, feedback)
    if (run.sim.status !== 'playing') {
      after += dt
      if (after > 1.3) {
        show(run.sim.status === 'dead' ? 'lost' : id === 5 ? 'finale' : 'victory')
        return
      }
    }
  } else {
    const next = Math.floor(time / 3.75)
    if (next >= (mode === 'intro' ? 2 : 3)) {
      action('skip')
      return
    }
    if (line !== next) {
      line = next
      ui.show(mode, id, line, false)
    }
  }
  run.draw(dt, input, mode, time)
  if (mode === 'playing') ui.hud(run.sim, input.pad, run.marker())
}

function loop(now: number) {
  const dt = Math.min(0.16, Math.max(0, (now - last) / 1000))
  last = now
  try {
    if (!document.hidden) tick(dt)
  } catch (error) {
    fail(error)
  }
  requestAnimationFrame(loop)
}
addEventListener('resize', () => cinema?.resize())
addEventListener('pagehide', save)
addEventListener('keydown', () => sound.unlock(), { once: true })
addEventListener('pointerdown', () => sound.unlock(), { once: true })
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ui.screen === 'playing' && run?.sim.status === 'playing') show('paused')
  last = performance.now()
})

if (import.meta.env.DEV) {
  // Provide read-only snapshots to Playwright. No setters or game shortcuts.
  Object.defineProperty(window, '__toy', {
    get() {
      const sim = run?.sim,
        info = cinema?.renderer.info.render
      return structuredClone({
        screen: ui.screen,
        id,
        stage: run?.stage,
        stats: { width: canvas.width, height: canvas.height, triangles: info?.triangles, calls: info?.calls },
        sim: sim && {
          p: sim.p,
          yaw: sim.yaw,
          state: sim.state,
          hp: sim.hp,
          maxHp: sim.maxHp,
          fuel: sim.fuel,
          collected: sim.collected,
          activated: sim.activated,
          solved: sim.solved,
          unlocked: sim.unlocked,
          cube: sim.cube,
          moving: sim.moving,
          hazards: sim.hazards,
          time: sim.time,
          status: sim.status,
          objective: sim.objective,
          hint: sim.hint,
          target: sim.target,
          scanTime: sim.scanTime,
          foes: sim.foes.map(({ p, hp, state, kind }) => ({ p, hp, state, kind })),
        },
      })
    },
  })
}
sync()
show('menu')
requestAnimationFrame(loop)
