import RAPIER from '@dimforge/rapier3d-compat'
import type { Controls, Foe, Fx, SavePoint, Simulation, Solid, Stage, V } from './contracts'

const GRAVITY = 19
const JUMP = 6.95
const RADIUS = 0.22
const SKIN = 0.012
const NO_SENSORS = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const approach = (x: number, end: number, speed: number) => x + clamp(end - x, -speed, speed)
const distance = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const planar = (a: V, b: V) => Math.hypot(a[0] - b[0], a[2] - b[2])
const vec = (v: V, rise = 0) => ({ x: v[0], y: v[1] + rise, z: v[2] })
const offset = (p: V, v: V, t: number): V => [p[0] + v[0] * t, p[1] + v[1] * t, p[2] + v[2] * t]
const feet = (body: RAPIER.RigidBody, height: number): V => {
  const { x, y, z } = body.translation()
  return [x, y - height / 2, z]
}

interface Platform {
  original: Solid
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
}

interface Drone extends Foe {
  home: Stage['enemies'][number]
  mode: 'patrol' | 'pursuit' | 'windup' | 'recovery' | 'charge' | 'defeat'
  timer: number
  flash: number
  angle: number
  cycle: number
  pattern: 'shock' | 'slam' | 'charge'
  vy: number
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
  halfHeight: number
}

interface Ledge {
  edge: V
  time: number
  grabbing: boolean
}

let ready: Promise<void> | undefined

/** The WASM module is shared. Each stage owns one independent world and can be freed in full. */
export async function createGame(stage: Stage, save?: SavePoint): Promise<Simulation> {
  await (ready ??= RAPIER.init())
  return new Adventure(stage, save)
}

class Adventure implements Simulation {
  p: V
  yaw = Math.PI
  state = 'idle'
  hp: number
  maxHp: number
  fuel = 1
  collected: boolean[]
  activated: boolean[]
  solved: boolean
  unlocked = false
  foes: Drone[] = []
  cube?: V
  hazards: V[] = []
  moving: V[] = []
  time = 0
  status: Simulation['status'] = 'playing'
  objective = ''
  hint = ''
  target: V
  scanTime = 0

  private readonly stage: Stage
  private readonly world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  private readonly controller = this.world.createCharacterController(SKIN)
  private readonly hero: RAPIER.RigidBody
  private readonly capsule: RAPIER.Collider
  private readonly obstacles = new Map<number, Solid>()
  private readonly platforms: Platform[] = []
  private readonly tokens: RAPIER.Collider[] = []
  private readonly mines: RAPIER.Collider[] = []
  private readonly gate: RAPIER.Collider
  private readonly block?: RAPIER.RigidBody
  private readonly pad?: RAPIER.Collider
  private readonly blockShape?: RAPIER.Collider
  private readonly events: Fx[] = []

  private checkpoint: V
  private stance?: RAPIER.Collider
  private ledge?: Ledge
  private climbingCooldown = 0
  private vx = 0
  private vz = 0
  private vy = 0
  private grounded = true
  private jumped = 0
  private coyote = 0
  private buffer = 0
  private landing = 0
  private jetting = false
  private pulling = false
  private tethered = false
  private cooldown = 0
  private attack = 0
  private dash = 0
  private dashCooldown = 0
  private invulnerable = 0
  private hit = 0
  private puzzleWarning = 0
  private taughtJump = false
  private taughtJet = false
  private taughtDouble = false
  private warned = false

  constructor(stage: Stage, save?: SavePoint) {
    this.stage = stage
    this.maxHp = this.hp = 5 + Math.floor((stage.id - 1) / 2)
    this.checkpoint = [...(save?.p ?? stage.spawn)]
    this.p = [...this.checkpoint]
    this.target = stage.exit
    this.collected = stage.cells.map((_, i) => !!save?.collected[i])
    this.activated = stage.switches.map((_, i) => !!save?.activated[i])
    this.solved = !!save?.solved || stage.id === 2 || stage.id === 5

    for (const solid of stage.solids) {
      const [x, y, z] = solid.p
      const [w, h, d] = solid.size
      const shape = RAPIER.ColliderDesc.cuboid(w / 2, h / 2, d / 2).setFriction(solid.ice ? 0.015 : 0.8)
      if (solid.moving) {
        const body = this.world.createRigidBody(
          RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z),
        )
        const collider = this.world.createCollider(shape, body)
        this.platforms.push({ body, collider, original: solid })
        this.moving.push([...solid.p])
        this.obstacles.set(collider.handle, { ...solid, p: this.moving.at(-1)! })
      } else {
        const collider = this.world.createCollider(shape.setTranslation(x, y, z))
        this.obstacles.set(collider.handle, solid)
      }
    }
    this.controller.enableSnapToGround(0.09)
    this.controller.setMaxSlopeClimbAngle(0.65)
    this.controller.setMinSlopeSlideAngle(0.76)
    this.controller.enableAutostep(0.18, 0.08, false)
    this.controller.setApplyImpulsesToDynamicBodies(false)

    this.hero = this.makeBody(this.p, 0.5 + SKIN)
    this.capsule = this.world.createCollider(RAPIER.ColliderDesc.capsule(0.5 - RADIUS, RADIUS), this.hero)
    for (const point of stage.cells) this.tokens.push(this.sensor(point, 0.5, 0.72))
    this.gate = this.sensor(stage.exit, 0.54, 1.03)
    for (const hazard of stage.hazards) {
      this.hazards.push([...hazard.p])
      this.mines.push(this.sensor(hazard.p, 0.33, 0.43, true))
    }
    for (const [i, enemy] of stage.enemies.entries()) {
      const { p, kind } = enemy
      const maxHp = kind === 'boss' ? 21 : kind === 'mini' ? 10 : stage.id < 4 ? 2 : 3
      const dead = !!save?.defeated[i]
      const halfHeight = kind === 'boss' ? 0.95 : kind === 'mini' ? 0.675 : 0.4
      const body = this.makeBody(p, halfHeight + SKIN)
      const collider = this.world.createCollider(
        RAPIER.ColliderDesc.capsule(halfHeight * 0.32, halfHeight * 0.68),
        body,
      )
      // Ignore other toys during the sweep. A charging opponent may never pin Alino to a wall.
      if (dead) body.setEnabled(false)
      this.foes.push({
        p: [...p],
        yaw: 0,
        kind,
        hp: dead ? 0 : maxHp,
        maxHp,
        state: dead ? 'defeat' : 'idle',
        home: enemy,
        mode: dead ? 'defeat' : 'patrol',
        timer: 0,
        flash: 0,
        angle: 0,
        cycle: 0,
        pattern: 'shock',
        vy: 0,
        body,
        collider,
        halfHeight,
      })
    }
    if (stage.cube && stage.plate) {
      const p = this.solved ? stage.plate : stage.cube
      this.cube = [...p]
      this.block = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(p[0], p[1] + 0.381, p[2])
          .lockRotations()
          .setLinearDamping(1.8)
          .setCcdEnabled(true),
      )
      this.blockShape = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(0.375, 0.375, 0.375).setFriction(0.93).setMass(1.2),
        this.block,
      )
      this.pad = this.sensor(stage.plate, 0.16, 0.38)
      if (this.solved) this.block.setBodyType(RAPIER.RigidBodyType.Fixed, true)
    }
    this.world.step()
    this.updateMission()
  }

  private makeBody(p: V, rise: number) {
    return this.world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p[0], p[1] + rise, p[2]),
    )
  }

  private sensor(p: V, height: number, radius: number, moves = false) {
    const shape = RAPIER.ColliderDesc.ball(radius)
      .setSensor(true)
      .setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL)
    return moves
      ? this.world.createCollider(shape, this.makeBody(p, height))
      : this.world.createCollider(shape.setTranslation(p[0], p[1] + height, p[2]))
  }

  private emit(kind: Fx['kind'], p: V = this.p, value?: number) {
    this.events.push({ kind, p: [...p], value })
  }

  /** Advance only on the fixed simulation clock. Timers freeze during menus and cinematics. */
  step(dt: number, input: Controls) {
    this.events.length = 0
    if (this.status !== 'playing') return this.events
    this.time += dt
    this.world.timestep = dt
    this.invulnerable -= dt
    this.hit -= dt
    this.attack -= dt
    this.cooldown -= dt
    this.landing -= dt
    this.climbingCooldown -= dt
    this.dash -= dt
    this.dashCooldown -= dt
    this.scanTime = Math.max(0, this.scanTime - dt)
    this.puzzleWarning -= dt

    if (input.scan && this.scanTime < 3.9) {
      this.scanTime = 5
      this.emit('scan', this.p, 9)
      if (this.stage.id === 1 && !this.solved && distance(this.p, this.stage.exit) < 3.5) {
        this.solved = true
        this.emit('switch', this.stage.exit)
      }
    }
    if (input.pulse && this.cooldown <= 0 && this.hit <= 0) this.pulse()
    this.moveHero(dt, input, this.movePlatforms())
    this.moveBlock(input)
    for (const foe of this.foes) this.moveDrone(dt, foe)
    this.world.step()
    this.p = feet(this.hero, 1)
    this.readTriggers()
    this.updateMission()
    this.animate(input)
    return this.events
  }

  private movePlatforms(): V {
    let carry: V = [0, 0, 0]
    this.platforms.forEach(({ body, collider, original }, i) => {
      const now = this.moving[i]
      const to = offset(original.p, original.moving!, Math.sin(this.time * 1.35))
      body.setNextKinematicTranslation(vec(to))
      if (this.stance?.handle === collider.handle) {
        carry = [to[0] - now[0], to[1] - now[1], to[2] - now[2]]
      }
      now[0] = to[0]
      now[1] = to[1]
      now[2] = to[2]
    })
    this.stage.hazards.forEach(({ p, offset: amplitude }, i) => {
      const pos = offset(p, amplitude, Math.sin(this.time * 1.8))
      this.hazards[i] = pos
      this.mines[i].parent()!.setNextKinematicTranslation(vec(pos, 0.33))
    })
    return carry
  }

  private moveHero(dt: number, input: Controls, carry: V) {
    const amount = Math.hypot(input.x, input.z)
    const x = input.x / Math.max(1, amount)
    const z = input.z / Math.max(1, amount)
    if (input.jump) this.buffer = 0.14
    else this.buffer -= dt
    this.coyote = this.grounded ? 0.12 : this.coyote - dt
    const prevGround = this.grounded
    const wasJetting = this.jetting
    this.jetting = false
    if (input.dash && this.dashCooldown <= 0 && this.hit <= 0) {
      this.ledge = undefined
      this.climbingCooldown = 0.27
      this.dash = 0.21
      this.dashCooldown = 0.74
      this.invulnerable = Math.max(0.32, this.invulnerable)
      this.yaw = amount > 0.05 ? Math.atan2(x, z) : this.yaw
      this.vx = Math.sin(this.yaw) * 9
      this.vz = Math.cos(this.yaw) * 9
      this.emit('dash')
    }
    if (this.ledge) {
      const edge = this.ledge.edge
      const toward = x * (edge[0] - this.p[0]) + z * (edge[2] - this.p[2])
      this.ledge.time += dt
      if (toward < -0.15 || this.ledge.time > 1.25) {
        this.release()
      } else if (this.ledge.grabbing && (input.jump || (toward > 0.02 && this.ledge.time >= 0.13))) {
        this.ledge.grabbing = false
        this.buffer = 0
        this.emit('climb', edge)
      }
    }

    if (this.ledge) {
      const { edge, grabbing } = this.ledge
      const height = edge[1] - this.p[1]
      this.vy = grabbing ? 0 : clamp(height / dt, -3, 4.8)
      this.vx = this.vz = 0
      if (!grabbing && height < 0.02) {
        this.vx = clamp((edge[0] - this.p[0]) / dt, -3.6, 3.6)
        this.vz = clamp((edge[2] - this.p[2]) / dt, -3.6, 3.6)
        if (planar(this.p, edge) < 0.08) {
          this.release()
          this.vy = -1
        }
      }
    } else {
      if (this.dash <= 0 && this.hit <= 0) {
        const ice = this.stance && this.obstacles.get(this.stance.handle)?.ice
        const speed = this.tethered ? 2.9 : input.slow ? 2.1 : 5.1
        const accel = ice ? 7.3 : this.grounded ? 42 : 30
        this.vx = approach(this.vx, x * speed, accel * dt)
        this.vz = approach(this.vz, z * speed, accel * dt)
        if (amount > 0.05 && !this.tethered) {
          const diff = Math.atan2(x, z) - this.yaw
          this.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-21 * dt))
        }
      }
      if (this.buffer > 0 && this.jumped < 2 && this.hit <= 0) {
        this.jumped = this.coyote > 0 && !this.jumped ? 1 : 2
        this.taughtJump = true
        this.taughtDouble ||= this.jumped === 2
        this.vy = JUMP
        this.coyote = this.buffer = 0
        this.emit('jump', this.p, this.jumped)
      }
      if (input.jet && this.fuel > 0 && this.hit <= 0) {
        this.jetting = this.taughtJet = true
        if (!wasJetting) this.emit('jet')
        this.fuel = Math.max(0, this.fuel - dt / (1.04 + 0.085 * (this.stage.id - 1)))
        this.vy =
          this.vy >= 4.2
            ? Math.max(4.2, this.vy - GRAVITY * dt)
            : Math.min(4.2, Math.max(this.vy, 0) + 32 * dt)
      } else {
        this.vy = this.grounded && this.vy <= 0 ? -1.4 : Math.max(-16, this.vy - GRAVITY * dt)
        if (this.grounded && !input.jet) this.fuel = Math.min(1, this.fuel + dt * 0.67)
      }
    }

    const delta = { x: this.vx * dt + carry[0], y: this.vy * dt + carry[1], z: this.vz * dt + carry[2] }
    const cc = this.controller
    cc.computeColliderMovement(
      this.capsule,
      delta,
      NO_SENSORS,
      undefined,
      (c) => this.obstacles.has(c.handle) || c.handle === this.blockShape?.handle,
    )
    const m = cc.computedMovement()
    const riding = this.stance && this.obstacles.get(this.stance.handle)?.moving
    let obstructed = false
    this.grounded = cc.computedGrounded() && this.vy <= 0 && !this.ledge
    this.stance = undefined
    for (let i = 0; i < cc.numComputedCollisions(); i++) {
      const hit = cc.computedCollision(i)
      if (!hit?.collider) continue
      if (hit.normal1.y < 0.67) obstructed = true
      if (hit.normal1.y > 0.67 && this.grounded) this.stance = hit.collider
      if (hit.normal1.y < -0.64 && this.vy > 0) this.vy = 0
      if (
        this.vy <= 0 &&
        !this.jetting &&
        !this.ledge &&
        !this.tethered &&
        this.climbingCooldown <= 0 &&
        hit.normal1.x * x + hit.normal1.z * z < -0.4
      ) {
        const solid = this.obstacles.get(hit.collider.handle)
        if (solid && !solid.moving) this.findLedge(solid)
      }
    }
    // Rapier can impart some of a moving body's velocity itself. Keep exact deck-relative
    // movement on an unobstructed ride so a stationary passenger does not drift off.
    if (riding && !obstructed && this.grounded && this.stance) {
      m.x = delta.x
      m.z = delta.z
    }
    this.hero.setNextKinematicTranslation({
      x: this.p[0] + m.x,
      y: this.p[1] + m.y + 0.5,
      z: this.p[2] + m.z,
    })
    if (this.grounded) {
      if (!prevGround && this.vy < -2.4) {
        this.landing = 0.13
        this.emit('land')
      }
      this.vy = this.jumped = 0
    }
  }

  /** Mantle in two sweeps (up, then inward). Both pass through the same controller as ordinary movement. */
  private findLedge({ p, size }: Solid) {
    const top = p[1] + size[1] / 2
    const gap = top - this.p[1]
    if (gap < 0.18 || gap > 1.02 || size[0] < 0.43 || size[2] < 0.43) return
    const project = (axis: 0 | 2) => {
      const edge = Math.max(0, size[axis] / 2 - 0.3)
      return clamp(this.p[axis], p[axis] - edge, p[axis] + edge)
    }
    const edge: V = [project(0), top + SKIN + 0.035, project(2)]
    // Reject a climb into a shelf with no headroom.
    for (const solid of this.obstacles.values()) {
      if (solid.p[1] + solid.size[1] / 2 <= edge[1] || solid.p[1] - solid.size[1] / 2 >= edge[1] + 1) continue
      if (
        Math.abs(edge[0] - solid.p[0]) < solid.size[0] / 2 + RADIUS &&
        Math.abs(edge[2] - solid.p[2]) < solid.size[2] / 2 + RADIUS
      )
        return
    }
    this.ledge = { edge, time: 0, grabbing: true }
    this.grounded = false
    this.yaw = Math.atan2(edge[0] - this.p[0], edge[2] - this.p[2])
    this.emit('grab', edge)
  }

  private release() {
    this.ledge = undefined
    this.climbingCooldown = 0.24
  }

  private moveBlock(input: Controls) {
    if (!this.block || !this.cube || this.solved) return
    const wasTethered = this.tethered
    this.tethered =
      input.grab &&
      this.hit <= 0 &&
      this.dash <= 0 &&
      !this.ledge &&
      distance(this.p, this.cube) < (wasTethered ? 4.25 : 3)
    if (!this.tethered) return
    if (!wasTethered) {
      this.emit('grab', this.cube)
      this.yaw = Math.atan2(this.cube[0] - this.p[0], this.cube[2] - this.p[2])
    }
    // Preserve the original grip direction so walking backwards pulls and walking forwards pushes.
    const dx = Math.sin(this.yaw)
    const dz = Math.cos(this.yaw)
    this.pulling = input.x * dx + input.z * dz < -0.04
    const target: V = [this.p[0] + dx * 1.03, this.p[1] + 0.15, this.p[2] + dz * 1.03]
    const plate = this.stage.plate!
    const close = distance(this.cube, plate) < 1.22 || distance(target, plate) < 1.03
    const to = close ? plate : target
    this.block.setLinvel(
      {
        x: clamp((to[0] - this.cube[0]) * 10, -7, 7),
        y: clamp((to[1] - this.cube[1]) * 10, -6, 6),
        z: clamp((to[2] - this.cube[2]) * 10, -7, 7),
      },
      true,
    )
  }

  private pulse() {
    const radius = 3.25
    const damage = this.stage.id === 5 ? 3 : this.stage.id >= 3 ? 2 : 1
    this.attack = 0.24
    this.cooldown = 0.36
    this.emit('pulse', this.p, radius)
    for (const foe of this.foes) {
      if (foe.hp <= 0 || distance(this.p, foe.p) > radius + 0.35 * foe.halfHeight) continue
      foe.hp = Math.max(0, foe.hp - damage)
      foe.flash = 0.17
      this.emit('enemyHit', foe.p, damage)
      if (!foe.hp) {
        foe.mode = 'defeat'
        foe.state = 'defeat'
        foe.body.setEnabled(false)
      }
    }
    this.stage.switches.forEach((p, i) => {
      if (!this.activated[i] && distance(this.p, p) < radius) {
        this.activated[i] = true
        this.emit('switch', p, i)
      }
    })
    if (this.stage.id === 4) this.solved = this.activated.every(Boolean)
  }

  /** Patrol around the spawn, chase nearby toys, telegraph a pattern and commit before recovering. */
  private moveDrone(dt: number, foe: Drone) {
    if (!foe.hp) return
    foe.p = feet(foe.body, foe.halfHeight * 2)
    const boss = foe.kind === 'boss'
    const mini = foe.kind === 'mini'
    const radius = boss ? 2.65 : mini ? 2.05 : 1.25
    const dist = distance(foe.p, this.p)
    const near = planar(foe.p, this.p)
    const height = this.p[1] - foe.p[1]
    const sight = boss ? 9 : mini ? 7 : 5.6
    const playerAngle = Math.atan2(this.p[0] - foe.p[0], this.p[2] - foe.p[2])
    let speed = 0
    foe.timer -= dt
    foe.flash -= dt
    if (foe.mode === 'patrol' && dist <= sight) foe.mode = 'pursuit'
    if (foe.mode === 'recovery' && foe.timer <= 0) foe.mode = 'pursuit'
    if (foe.mode === 'pursuit' && dist > sight + 4) foe.mode = 'patrol'

    switch (foe.mode) {
      case 'patrol': {
        const dx = foe.home.p[0] + foe.home.patrol * Math.sin(this.time * 1.18) - foe.p[0]
        const dz = foe.home.p[2] - foe.p[2]
        if (Math.hypot(dx, dz) > 0.04) {
          foe.yaw = Math.atan2(dx, dz)
          speed = Math.min(1.05, Math.hypot(dx, dz) * 3)
        }
        foe.state = speed ? 'walk' : 'idle'
        break
      }
      case 'pursuit': {
        foe.yaw = playerAngle
        speed = near > radius * 0.48 ? (boss ? 2.85 : mini ? 2.35 : 1.92) : 0
        foe.state = speed ? 'run' : 'idle'
        if (near < radius * 0.9 + 0.12 && Math.abs(height) < 1.05) {
          foe.mode = 'windup'
          foe.pattern =
            boss && foe.cycle % 3 === 1
              ? 'charge'
              : (boss && foe.cycle % 3 === 2) || (mini && foe.cycle % 2 === 0)
                ? 'slam'
                : 'shock'
          foe.angle = playerAngle
          foe.state = 'windup'
          foe.timer = boss ? (foe.hp < 11 ? 0.48 : 0.67) : mini ? 0.83 : 0.68
          speed = 0
        }
        break
      }
      case 'windup':
        foe.state = 'windup'
        if (foe.timer <= 0) {
          foe.cycle++
          foe.state = 'attack'
          if (foe.pattern === 'charge') {
            foe.mode = 'charge'
            foe.timer = 0.52
          } else {
            this.emit('blast', foe.p, radius)
            if (near <= radius && Math.abs(height) < (foe.pattern === 'slam' ? 0.52 : 1.03)) {
              this.hurt(foe.p)
            }
            foe.mode = 'recovery'
            foe.timer = boss ? 0.85 : mini ? 1.17 : 1.28
          }
        }
        break
      case 'charge':
        foe.yaw = foe.angle
        speed = 7.9
        foe.state = 'attack'
        if (dist < 1.23) this.hurt(foe.p)
        if (foe.timer <= 0) {
          foe.mode = 'recovery'
          foe.timer = 1.24
          this.emit('blast', foe.p, 1)
        }
        break
      case 'recovery':
        foe.state = foe.timer > (boss ? 0.59 : 0.96) ? 'attack' : 'idle'
        break
    }
    if (foe.flash > 0 && foe.mode !== 'windup') foe.state = 'hit'
    const cc = this.controller
    foe.vy = Math.max(-12, foe.vy - GRAVITY * dt)
    const v = { x: Math.sin(foe.yaw) * speed * dt, y: foe.vy * dt, z: Math.cos(foe.yaw) * speed * dt }
    cc.computeColliderMovement(foe.collider, v, NO_SENSORS, undefined, (c) => this.obstacles.has(c.handle))
    const d = cc.computedMovement()
    // Spring over furniture edges, but never walk through the cabinet.
    if (cc.computedGrounded() && foe.vy < 0) {
      const blocked = Math.hypot(d.x, d.z) < speed * dt * 0.32
      foe.vy = foe.mode === 'pursuit' && (blocked || (height > 1.06 && near < 2.5)) ? 8.85 : 0
    }
    foe.body.setNextKinematicTranslation({
      x: foe.p[0] + d.x,
      y: foe.p[1] + foe.halfHeight + d.y,
      z: foe.p[2] + d.z,
    })
  }

  private hurt(source: V) {
    if (this.invulnerable > 0 || this.hp <= 0) return
    this.hp--
    this.invulnerable = 1.38
    this.hit = 0.2
    this.release()
    const len = Math.max(0.01, planar(this.p, source))
    this.vx = ((this.p[0] - source[0]) / len) * 3.5
    this.vz = ((this.p[2] - source[2]) / len) * 3.5
    this.vy = 2.4
    this.emit('hit')
  }

  private resetBlock(p: V) {
    this.tethered = false
    this.block!.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.block!.setTranslation(vec(p, 0.379), true)
    this.cube = [...p]
  }

  private readTriggers() {
    if (this.block && this.blockShape && this.pad && !this.solved) {
      this.cube = feet(this.block, 0.75)
      if (
        this.world.intersectionPair(this.pad, this.blockShape) &&
        planar(this.cube, this.stage.plate!) < 0.56
      ) {
        this.solved = true
        this.resetBlock(this.stage.plate!)
        this.block.setBodyType(RAPIER.RigidBodyType.Fixed, true)
        this.emit('switch', this.stage.plate!)
      } else if (
        this.cube[1] < this.stage.cube![1] - 0.72 ||
        planar(this.cube, this.stage.cube!) > planar(this.stage.cube!, this.stage.plate!) + 3.5
      ) {
        this.resetBlock(this.stage.cube!)
      }
    }
    this.mines.forEach((mine, i) => {
      if (this.world.intersectionPair(mine, this.capsule)) this.hurt(this.hazards[i])
    })
    if (this.p[1] < -2) this.hp = 0
    if (!this.hp) {
      this.status = 'dead'
      this.emit('die')
      return
    }
    this.tokens.forEach((token, i) => {
      if (this.collected[i] || !this.world.intersectionPair(token, this.capsule)) return
      this.collected[i] = true
      this.fuel = 1
      this.hp = Math.min(this.maxHp, this.hp + 1)
      this.emit('pickup', this.stage.cells[i], i)
      // Save an authored stationary surface, never the player's mid-jump position or a moving lift.
      if (i === 1) {
        this.checkpoint = [...this.stage.cells[i]]
        this.emit('checkpoint', this.checkpoint)
      }
    })
    this.unlocked = this.isReady()
    if (
      this.world.intersectionPair(this.gate, this.capsule) &&
      Math.abs(this.p[1] - this.stage.exit[1]) < 0.24
    ) {
      if (this.unlocked) {
        this.status = 'won'
        this.emit('win', this.stage.exit)
      } else if (!this.warned) {
        this.puzzleWarning = 2
        this.warned = true
      }
    } else this.warned = false
  }

  private isReady() {
    return (
      this.solved &&
      this.collected.every(Boolean) &&
      this.activated.every(Boolean) &&
      this.foes.every((f) => f.hp === 0)
    )
  }

  private updateMission() {
    const missing = this.collected.indexOf(false)
    const button = this.activated.indexOf(false)
    const foe = this.foes.find((f) => f.hp > 0)
    const close = this.foes.find((f) => f.hp > 0 && distance(this.p, f.p) < 4)
    const id = this.stage.id
    this.unlocked = this.isReady()
    this.hint = ''
    if (missing >= 0) {
      this.objective = 'Kumpulkan sel energi'
      this.target = this.stage.cells[missing]
      if (id === 1) {
        this.hint =
          !this.taughtJump && planar(this.p, this.stage.spawn) < 1.5
            ? '[WASD] Bergerak  ·  [Space] Lompat'
            : !this.taughtDouble
              ? 'Tekan [Space] dua kali untuk lompat ganda'
              : !this.taughtJet
                ? 'Tahan [F] untuk menyalakan jetpack'
                : '[Q] Pindai tujuan  ·  [Ctrl] Berjalan'
      } else if (id === 2) this.hint = '[Shift] Hindari ranjau yang bergerak'
      else if (id === 3) this.hint = 'Gunakan [F] untuk naik ke meja'
      else if (id === 4) this.hint = 'Lantai licin! Tahan [Ctrl] untuk memperlambat'
      else this.hint = 'Jelajahi rumah pohon  ·  [Q] Pindai'
    } else if (button >= 0) {
      this.objective =
        'Aktifkan sakelar (' + this.activated.filter(Boolean).length + '/' + this.activated.length + ')'
      this.target = this.stage.switches[button]
      this.hint = 'Dekati sakelar dan tekan [J]'
    } else if (!this.solved && this.cube && this.stage.plate) {
      this.objective = 'Geser kubus ke pelat'
      this.target = this.tethered ? this.stage.plate : this.cube
      this.hint = this.tethered
        ? '[WASD] Dorong atau tarik ke pelat'
        : 'Dekati kubus lalu tahan [E] untuk magnet'
    } else if (foe) {
      this.objective =
        foe.kind === 'boss'
          ? 'Bebaskan Antie'
          : foe.kind === 'mini'
            ? 'Kalahkan penjaga dapur'
            : 'Nonaktifkan penjaga'
      this.target = foe.p
      this.hint = '[J] Pulsa energi  ·  [Shift] Menghindar'
    } else if (this.unlocked) {
      this.objective = id === 5 ? 'Temui Antie' : 'Capai pintu keluar'
      this.target = this.stage.exit
      this.hint = '[Q] Pindai tujuan'
    } else {
      this.objective = 'Pindai jejak Antie'
      this.target = this.stage.exit
      this.hint = 'Tekan [Q] di dekat pintu keluar'
    }
    if (close)
      this.hint =
        close.mode === 'windup' ? '[Shift] Hindari serangan!' : '[J] Pulsa energi  ·  [Shift] Menghindar'
    if (this.puzzleWarning > 0 && !this.unlocked && (id !== 1 || missing >= 0)) {
      this.hint = 'Pintu terkunci  ·  [Q] Cari tujuan'
    }
    if (this.ledge) this.hint = 'Terus maju atau tekan [Space] untuk memanjat'
    if (this.fuel <= 0 && !this.grounded) this.hint = 'Mendarat untuk mengisi jetpack'
  }

  private animate(input: Controls) {
    const speed = Math.hypot(this.vx, this.vz)
    this.state =
      this.status === 'won'
        ? 'victory'
        : this.status === 'dead'
          ? 'defeat'
          : this.hit > 0
            ? 'hit'
            : this.dash > 0
              ? 'dodge'
              : this.ledge
                ? this.ledge.grabbing
                  ? 'grabbing'
                  : 'climbing'
                : this.attack > 0
                  ? 'attack'
                  : this.jetting
                    ? 'jetpack'
                    : this.tethered
                      ? speed < 0.15
                        ? 'grabbing'
                        : this.pulling
                          ? 'pulling'
                          : 'pushing'
                      : !this.grounded
                        ? this.jumped === 2
                          ? 'double'
                          : 'jump'
                        : this.landing > 0
                          ? 'landing'
                          : speed > 0.2
                            ? input.slow || speed < 2.4
                              ? 'walk'
                              : 'run'
                            : 'idle'
  }

  save(): SavePoint {
    return {
      p: [...this.checkpoint],
      collected: [...this.collected],
      activated: [...this.activated],
      solved: this.solved,
      defeated: this.foes.map((f) => !f.hp),
    }
  }

  respawn() {
    this.p = [...this.checkpoint]
    this.hero.setTranslation(vec(this.p, 0.5 + SKIN), true)
    this.hero.setNextKinematicTranslation(vec(this.p, 0.5 + SKIN))
    this.vx = this.vy = this.vz = 0
    this.dash = this.hit = this.attack = this.landing = this.jumped = this.buffer = 0
    this.cooldown = this.dashCooldown = this.climbingCooldown = this.scanTime = 0
    this.jetting = this.tethered = false
    this.grounded = true
    this.stance = this.ledge = undefined
    this.yaw = Math.PI
    this.hp = this.maxHp
    this.fuel = 1
    this.invulnerable = 2
    this.status = 'playing'
    this.state = 'idle'
    if (this.stage.cube && !this.solved) this.resetBlock(this.stage.cube)
    for (const foe of this.foes) {
      if (!foe.hp) continue
      foe.p = [...foe.home.p]
      foe.body.setTranslation(vec(foe.p, foe.halfHeight + SKIN), true)
      foe.body.setNextKinematicTranslation(vec(foe.p, foe.halfHeight + SKIN))
      foe.mode = 'patrol'
      foe.state = 'idle'
      foe.vy = foe.flash = foe.timer = 0
    }
    this.world.step()
    this.updateMission()
  }

  dispose() {
    this.world.free()
  }
}
