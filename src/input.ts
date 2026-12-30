import type { Controls } from './contracts'

export const touchCapable = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
const clamp = (x: number) => Math.max(-1, Math.min(1, x))
const keyMap: Record<string, string> = {
  ArrowLeft: 'KeyA',
  ArrowRight: 'KeyD',
  ArrowUp: 'KeyW',
  ArrowDown: 'KeyS',
  ControlRight: 'ControlLeft',
  ShiftRight: 'ShiftLeft',
}
const padMap = [
  'Space',
  'ShiftLeft',
  'KeyJ',
  'KeyQ',
  'KeyE',
  'KeyF',
  'KeyE',
  'KeyJ',
  '',
  'Escape',
  'ControlLeft',
  '',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]

export class Input {
  yaw = 0
  pitch = 0.36
  zoom = 4.25
  pad = false
  playing = false
  private keys = new Set<string>()
  private edge = new Set<string>()
  private sticks = [0, 0]
  private axis = [0, 0]
  private padDown = new Set<number>()
  private pointers = new Map<number, { id: string; x: number; y: number }>()
  private jumpTime = 0

  constructor(private command: (key: string) => void) {
    addEventListener('keydown', (e) => {
      if (e.repeat || (e.ctrlKey && !this.playing) || e.metaKey || e.altKey) return
      if (
        ['Space', 'Enter', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(e.code) &&
        !(e.target instanceof HTMLInputElement)
      )
        e.preventDefault()
      this.pad = false
      this.press(e.code)
    })
    addEventListener('keyup', (e) => this.release(e.code))
    addEventListener('blur', () => this.reset())
    addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('wheel', (e) => {
      if (this.playing) this.zoom = Math.min(7, Math.max(2.25, this.zoom + e.deltaY * 0.003))
    })
    addEventListener('pointerdown', (e) => {
      if (!this.playing) return
      const el = e.target as HTMLElement
      const button = el.closest<HTMLElement>('[data-key],button')
      if (button && !button.dataset.key) return
      const id = button?.dataset.key ?? 'look'
      this.pad = false
      let x = e.clientX,
        y = e.clientY
      if (id === 'stick') {
        const box = button!.getBoundingClientRect()
        x = box.x + box.width / 2
        y = box.y + box.height / 2
      } else if (id !== 'look') this.press(id)
      this.pointers.set(e.pointerId, { id, x, y })
      el.setPointerCapture(e.pointerId)
      if (id === 'stick') this.pointerMove(e)
    })
    addEventListener('pointermove', (e) => this.pointerMove(e))
    const up = (e: PointerEvent) => {
      const info = this.pointers.get(e.pointerId)
      if (!info) return
      this.pointers.delete(e.pointerId)
      if (info.id === 'stick') {
        this.sticks = [0, 0]
        document.getElementById('knob')?.style.removeProperty('transform')
      } else if (info.id === 'look') {
        if (
          e.type === 'pointerup' &&
          e.pointerType === 'mouse' &&
          e.button === 0 &&
          Math.hypot(e.clientX - info.x, e.clientY - info.y) < 5
        )
          this.edge.add('KeyJ')
      } else this.release(info.id)
    }
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
  }
  private pointerMove(e: PointerEvent) {
    const info = this.pointers.get(e.pointerId)
    if (!info) return
    if (info.id === 'look') {
      this.orbit(-e.movementX * 0.005, e.movementY * 0.004)
    } else if (info.id === 'stick') {
      const knob = document.getElementById('knob')
      if (!knob) return
      const r = knob.parentElement!.clientWidth * 0.34
      const dx = e.clientX - info.x,
        dy = e.clientY - info.y
      const len = Math.max(r, Math.hypot(dx, dy))
      this.sticks = [dx / len, dy / len]
      knob.style.transform = 'translate(' + (dx * r) / len + 'px,' + (dy * r) / len + 'px)'
    }
  }
  private orbit(dx: number, dy: number) {
    this.yaw += dx
    this.pitch = Math.max(-0.15, Math.min(1.21, this.pitch + dy))
  }
  reset(camera = false) {
    this.keys.clear()
    this.edge.clear()
    this.pointers.clear()
    this.sticks = [0, 0]
    this.axis = [0, 0]
    this.jumpTime = 0
    if (camera) {
      this.pitch = 0.36
      this.yaw = 0
      this.zoom = 4.25
    }
  }
  private press(code: string) {
    const key = keyMap[code] || code
    if (!this.playing || code === 'Escape') {
      this.command(code)
      return
    }
    if (!this.keys.has(key)) this.edge.add(key)
    this.keys.add(key)
  }
  private release(code: string) {
    this.keys.delete(keyMap[code] || code)
    if (code === 'Space') this.jumpTime = 0
  }
  gamepad(dt: number) {
    const gp = navigator.getGamepads?.().find((g) => !!g)
    if (!gp) {
      if (this.padDown.size) {
        this.padDown.clear()
        this.reset()
      }
      this.axis = [0, 0]
      return
    }
    const axis = (i: number) => (Math.abs(gp.axes[i]) > 0.18 ? gp.axes[i] : 0)
    this.axis = [axis(0), axis(1)]
    if (this.playing) this.orbit(-axis(2) * dt * 2.85, axis(3) * dt * 2)
    gp.buttons.forEach((b, i) => {
      const key = padMap[i]
      if (!key) return
      if (b.pressed && !this.padDown.has(i)) {
        this.padDown.add(i)
        this.pad = true
        this.press(!this.playing && i === 0 ? 'Enter' : !this.playing && i === 1 ? 'Escape' : key)
      } else if (!b.pressed && this.padDown.delete(i)) this.release(key)
    })
  }
  frame(): Controls {
    const down = (code: string) => this.keys.has(code)
    let x = clamp(+down('KeyD') - +down('KeyA') + this.sticks[0] + this.axis[0])
    let z = clamp(+down('KeyS') - +down('KeyW') + this.sticks[1] + this.axis[1])
    const len = Math.max(1, Math.hypot(x, z))
    x /= len
    z /= len
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    this.jumpTime = down('Space') ? this.jumpTime + 1 / 60 : 0
    const result = {
      x: x * c + z * s,
      z: z * c - x * s,
      slow: down('ControlLeft') || Math.hypot(x, z) < 0.54,
      jump: this.edge.has('Space'),
      pulse: this.edge.has('KeyJ'),
      dash: this.edge.has('ShiftLeft'),
      scan: this.edge.has('KeyQ'),
      grab: down('KeyE'),
      jet: down('KeyF') || this.jumpTime > 0.32,
    }
    this.edge.clear()
    return result
  }
}
