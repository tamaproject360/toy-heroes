import { Group, Vector3 } from 'three'
import { Actor } from './actors'
import { Cinema } from './cinema'
import { createGame } from './gameplay'
import { Props } from './props'
import { createWorld } from './world'
import type { Fx, SavePoint, Simulation, Stage, V } from './contracts'
import type { Input } from './input'
import type { Quality } from './profile'
import type { Screen } from './ui'

const lerpAngle = (r: number, s: number, a: number) => r + Math.atan2(Math.sin(s - r), Math.cos(s - r)) * a
const add = (p: V, x: number, y: number, z: number): V => [p[0] + x, p[1] + y, p[2] + z]
const heights = { enemy: 0.8, mini: 1.35, boss: 1.9 }
type Level = Awaited<ReturnType<typeof createWorld>>

export class Session {
  readonly stage: Stage
  readonly sim: Simulation
  private actors = new Group()
  private hero: Actor
  private buddy: Actor
  private antie?: Actor
  private foes: Actor[] = []
  private props: Props
  private elapsed = 0
  private bank = 0
  private snap = true
  private target = new Vector3()
  private cameraFrom = new Vector3()
  private cameraRotation
  private transition = 0
  private death: number[] = []
  private lastMode: Screen = 'loading'

  static async load(
    cinema: Cinema,
    id: number,
    save: SavePoint | undefined,
    quality: Quality,
    progress: (value: number) => void,
  ) {
    const [room, hero, buddy] = await Promise.all([
      createWorld(id, cinema.renderer),
      Actor.load('alino'),
      Actor.load('buddy'),
    ])
    progress(60)
    const [sim, foes, antie] = await Promise.all([
      createGame(room.stage, save),
      Promise.all(room.stage.enemies.map(({ kind }) => Actor.load(kind === 'enemy' ? 'enemy' : 'boss'))),
      id === 5 ? Actor.load('antie') : undefined,
    ])
    progress(83)
    cinema.setup(room.stage, quality)
    const session = new Session(cinema, room, sim, hero, buddy, foes, antie)
    cinema.follow(sim.p, 0, 0.36, 4.25, 0, sim.moving, true)
    return session
  }
  private constructor(
    readonly cinema: Cinema,
    private world: Level,
    sim: Simulation,
    hero: Actor,
    buddy: Actor,
    foes: Actor[],
    antie?: Actor,
  ) {
    this.stage = world.stage
    this.sim = sim
    this.cameraRotation = cinema.camera.quaternion.clone()
    this.props = new Props(this.stage)
    this.hero = hero
    this.buddy = buddy
    this.antie = antie
    this.foes = foes
    this.actors.add(hero.root, buddy.root)
    buddy.root.scale.setScalar(0.65)
    if (antie) {
      this.actors.add(antie.root)
      antie.root.scale.setScalar(4.5)
      antie.root.position.set(...this.stage.exit)
    }
    foes.forEach((f, i) => {
      f.root.scale.setScalar(heights[sim.foes[i].kind])
      this.actors.add(f.root)
      this.death.push(sim.foes[i].hp ? 0 : 1)
    })
    this.hero.root.rotation.y = sim.yaw
    cinema.scene.add(this.world.root, this.props.root, this.actors)
  }

  events(dt: number, input: Input, send: (e: Fx) => void) {
    this.bank = Math.min(this.bank + dt, 0.15)
    while (this.bank >= 1 / 60) {
      for (const fx of this.sim.step(1 / 60, input.frame())) {
        this.props.emit(fx)
        send(fx)
      }
      this.bank -= 1 / 60
      if (this.sim.status !== 'playing') break
    }
  }

  draw(dt: number, input: Input, mode: Screen, phaseTime: number) {
    this.elapsed += dt
    const t = this.elapsed,
      { sim, cinema, stage } = this
    this.world.update(t)
    this.props.update(sim, t, dt)
    const intro = mode === 'intro',
      end = mode === 'finale'
    const pose = intro || end
    this.props.root.visible = !intro || stage.id === 3 || stage.id === 4 || stage.id === 5
    const p = sim.p
    this.hero.root.position.set(...p)
    this.hero.root.rotation.y = pose
      ? -0.28
      : lerpAngle(this.hero.root.rotation.y, sim.yaw, 1 - Math.exp(-dt * 18))
    this.hero.update(dt, pose ? (end ? 'victory' : 'idle') : sim.state)

    const buddy = this.buddy.root
    buddy.position.set(...add(p, -1, 0.22 + 0.07 * Math.sin(t * 3.4), -0.36))
    buddy.rotation.y = 0.72
    buddy.visible = pose || Math.hypot(stage.spawn[0] - p[0], stage.spawn[2] - p[2]) < 2.4
    if (!pose) buddy.position.set(...add(stage.spawn, -1.4, 0.08 + 0.07 * Math.sin(t * 3.4), -0.32))
    this.buddy.update(dt, end ? 'victory' : 'idle')
    if (this.antie) {
      this.antie.root.rotation.y = end ? -0.28 : 0
      this.antie.update(dt, sim.unlocked ? 'victory' : 'idle')
    }
    this.foes.forEach((foe, i) => {
      const f = sim.foes[i]
      if (!f.hp) this.death[i] += dt
      const forgiven = end && f.kind === 'boss'
      foe.root.visible = this.death[i] < 0.8 || forgiven
      if (!foe.root.visible) return
      foe.root.position.set(...(forgiven ? add(stage.exit, 1.44, 0, 1.1) : f.p))
      foe.root.rotation.y = forgiven ? -0.56 : f.yaw
      foe.root.scale.setScalar(
        forgiven ? 1.35 : heights[f.kind] * Math.min(1, Math.max(0, (0.8 - this.death[i]) * 3)),
      )
      foe.update(dt, forgiven ? 'idle' : f.state)
    })

    if (intro) {
      const u = Math.min(1, phaseTime / 3.75)
      if (stage.id === 5 && phaseTime < 3.75) {
        cinema.shot([6 - u * 5, 16 + u * 2, -10 + u * 3], [0, 11, 21], 63)
      } else if (stage.id === 5) {
        const b = sim.foes[0].p
        cinema.shot(add(b, -2.4 + 0.26 * Math.sin(t * 0.45), 1.23, 3.48), add(b, 0.4, 1.43, -0.44), 48)
      } else if (stage.id === 2 && phaseTime < 3.75) {
        cinema.shot([-3.4 + u, 1.1 - u * 0.45, 5.43], [-1.7, 0.56, 3.64], 40)
      } else if (stage.id === 3 && phaseTime < 3.75) {
        cinema.shot([0.7 + u, 1.71, -11.92], [0.5, 0.24, -9.07], 52)
      } else if (stage.id === 4 && phaseTime < 3.75) {
        cinema.shot([1.58 - u * 2.24, 8.79, 5.58], [0, 3.94, -2.7], 51)
      } else if (phaseTime < 3.75) {
        cinema.shot(add(p, 0.46 - u * 0.48, 0.88 - 0.23 * u, 1.86 - 0.58 * u), add(p, -0.06, 0.6, 0), 38)
      } else {
        cinema.shot(add(p, -1.48 + 0.14 * Math.sin(t * 0.8), 0.81, 1.8), add(p, -0.54, 0.58, 0), 41)
      }
    } else if (end) {
      const q = stage.exit
      this.hero.root.position.set(...add(q, -0.52, 0, 1.24))
      buddy.position.set(...add(q, -1.37, 0.27 + 0.08 * Math.sin(t * 3), 0.72))
      cinema.shot(add(q, 2.2 * Math.cos(phaseTime * 0.24), 2.4, 7.2), add(q, 0, 2, 0.5), 49)
    } else {
      if (this.lastMode === 'intro' && cinema.camera.position.distanceTo(this.hero.root.position) < 3.25) {
        this.cameraFrom.copy(cinema.camera.position)
        this.cameraRotation.copy(cinema.camera.quaternion)
        this.transition = 0.55
      }
      cinema.follow(p, input.yaw, input.pitch, input.zoom, dt, sim.moving, this.snap)
      if (this.transition > 0) {
        this.transition = Math.max(0, this.transition - dt)
        const s = this.transition / 0.55
        cinema.camera.position.lerp(this.cameraFrom, s * s)
        cinema.camera.quaternion.slerp(this.cameraRotation, s * s)
      }
      this.snap = false
    }
    this.lastMode = mode
    cinema.render(dt)
  }

  marker() {
    const { camera } = this.cinema
    const m = this.target.set(...this.sim.target)
    m.y += 1.26
    m.project(camera)
    const behind = m.z > 1
    const w = innerWidth,
      h = innerHeight
    let x = m.x * w * 0.5,
      y = -m.y * h * 0.5
    if (behind) {
      x = -x
      y = h * 0.5
    }
    const maxX = Math.min(w * 0.45, w * 0.5 - 38),
      maxY = h * 0.33
    const scale = Math.max(1, Math.abs(x) / maxX, Math.abs(y) / maxY)
    return { x: w * 0.5 + x / scale, y: h * 0.5 + y / scale, off: scale > 1, angle: Math.atan2(y, x) }
  }
  respawn() {
    this.sim.respawn()
    this.snap = true
    this.transition = 0
    this.hero.root.rotation.y = this.sim.yaw
  }
  dispose() {
    this.actors.removeFromParent()
    this.world.root.removeFromParent()
    this.world.dispose()
    this.props.dispose()
    this.sim.dispose()
  }
}
