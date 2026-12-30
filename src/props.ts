import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Fx, Simulation, Stage, V } from './contracts'

const blue = 0x13508d,
  yellow = 0xffb222,
  red = 0xff3b54,
  cyan = 0x36eeff,
  navy = 0x12254b
const half = Math.PI / 2
function lamp(c: number, power = 2.2) {
  return new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(power) })
}
function mesh(parent: T.Object3D, g: T.BufferGeometry, c: number | T.Material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(
    g,
    typeof c === 'number' ? new T.MeshStandardMaterial({ color: c, roughness: 0.37, metalness: 0.17 }) : c,
  )
  m.position.set(x, y, z)
  m.castShadow = typeof c === 'number'
  parent.add(m)
  return m
}
function ring(parent: T.Object3D, r: number, thick: number, c: number | T.Material, y = 0, flat = true) {
  const circle = mesh(parent, new T.TorusGeometry(r, thick, 8, 40), c, 0, y)
  if (flat) circle.rotation.x = half
  return circle
}
function rounded(parent: T.Object3D, p: V, size: V, c: number | T.Material, r = 0.04) {
  return mesh(parent, new RoundedBoxGeometry(...size, 2, r), c, ...p)
}
function star(parent: T.Object3D) {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 0.2,
      r = i % 2 === 0 ? 0.235 : 0.127
    shape[i ? 'lineTo' : 'moveTo'](-r * Math.sin(a), r * Math.cos(a))
  }
  shape.closePath()
  const m = mesh(
    parent,
    new T.ExtrudeGeometry(shape, { depth: 0.058, bevelSize: 0.025, bevelThickness: 0.032, bevelSegments: 3 }),
    new T.MeshStandardMaterial({
      color: 0xffd83b,
      metalness: 0.38,
      roughness: 0.23,
      emissive: 0xff9a04,
      emissiveIntensity: 1.08,
    }),
    0,
    0,
    -0.03,
  )
  m.castShadow = true
}
function radial() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const ctx = canvas.getContext('2d')!
  const g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.32, '#ffffff95')
  g.addColorStop(0.65, '#ffffff24')
  g.addColorStop(1, '#ffffff00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(canvas)
}

export class Props {
  readonly root = new T.Group()
  readonly barrier = new T.Group()
  private grad = radial()
  private cells: T.Group[] = []
  private marks: T.MeshBasicMaterial[] = []
  private gate = lamp(red)
  private portal?: T.Group
  private grate?: T.Group
  private feather?: T.Group
  private bread: T.Group[] = []
  private pad = lamp(cyan)
  private hazards: T.Group[] = []
  private platforms: T.Group[] = []
  private cube = new T.Group()
  private aim: T.Object3D[] = []
  private jet: T.Group[] = []
  private shadows: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = []
  private beam = mesh(this.root, new T.CylinderGeometry(0.014, 0.038, 1, 10), lamp(cyan))
  private pulses: Array<{
    model: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>
    age: number
    life: number
    size: number
  }> = []
  private sparks = new T.InstancedMesh(new T.OctahedronGeometry(0.044), lamp(0xffffff, 1.75), 128)
  private sparksData = Array.from({ length: 128 }, () => ({
    p: new T.Vector3(),
    vel: new T.Vector3(),
    life: 0,
  }))
  private stamp = new T.Object3D()
  private count = 0
  private cursor = 0
  constructor(private stage: Stage) {
    this.sparks.frustumCulled = false
    this.root.add(this.sparks)
    this.root.name = 'Interactables'
    for (const p of stage.cells) {
      const cell = this.group(p)
      star(cell)
      const orbit = ring(cell, 0.32, 0.013, lamp(0xffbe32, 2.8), 0, false)
      orbit.rotation.y = 0.35
      this.glow(cell, 0xffb12b, 1.25, 0.54)
      this.cells.push(cell)
      ring(this.group(p), 0.32, 0.016, lamp(yellow), 0.044)
    }
    const gate = this.group(stage.exit)
    if (stage.id !== 5) {
      this.portal = gate
      const base = rounded(gate, [0, 0.05, 0], [1.55, 0.1, 1.18], navy, 0.08)
      base.receiveShadow = true
      ring(gate, 0.7, 0.104, blue, 0.78, false)
      ring(gate, 0.685, 0.037, this.gate, 0.78, false).position.z = 0.09
      for (const x of [-1, 1]) {
        rounded(gate, [x * 0.63, 0.26, 0], [0.27, 0.48, 0.51], 0xffd5a2, 0.082)
        rounded(gate, [x * 0.63, 0.41, 0], [0.29, 0.065, 0.52], this.gate)
      }
      for (let i = 0; i < 2; i++) {
        const line = rounded(gate, [i ? 0.112 : -0.112, 0.81, 0], [0.09, 0.36, 0.054], this.gate)
        line.rotation.z = ((i ? -1 : 1) * Math.PI) / 4
      }
      if (stage.id === 1) {
        // A metallic flight feather marks the source of the scanner signal.
        const feather = (this.feather = this.group(stage.exit))
        const shaft = new T.MeshStandardMaterial({ color: 0xffca50, roughness: 0.2, metalness: 0.54 })
        rounded(feather, [0, 0, 0], [0.039, 0.89, 0.036], shaft)
        for (let i = 0; i < 7; i++)
          for (const dir of [-1, 1]) {
            const length = 0.088 + 0.165 * Math.sin((i + 1) * 0.42)
            const vane = rounded(
              feather,
              [dir * length * 0.41, i * 0.083 - 0.24, 0],
              [length, 0.071, 0.047],
              i % 3 === 0 ? shaft : 0x713994,
              0.025,
            )
            vane.rotation.z = dir * 0.51
          }
        this.glow(feather, 0xffbb52, 1.1, 0.4)
      }
      if (stage.id === 2) {
        // The servo grille retracts to reveal the tunnel behind the sofa.
        this.grate = this.group([2.5, 0, -13.53])
        rounded(this.grate, [0, 1.03, 0], [2.32, 2.08, 0.15], 0x2c4560, 0.095)
        for (let i = 0; i < 6; i++)
          rounded(this.grate, [0, 0.24 + 0.314 * i, 0.079], [2.1, 0.176, 0.12], 0x819eae, 0.04)
        for (const x of [-1, 1]) rounded(this.grate, [x, 0.16, 0.12], [0.115, 0.075, 0.06], this.gate)
      }
    } else {
      gate.add(this.barrier)
      for (let i = 0; i < 4; i++) ring(this.barrier, 1.27, 0.029, this.gate, 0.14 + i * 1.54)
      const force = new T.MeshBasicMaterial({
        color: 0x9a78fb,
        transparent: true,
        opacity: 0.23,
        depthWrite: false,
        side: T.DoubleSide,
      })
      mesh(this.barrier, new T.CylinderGeometry(1.27, 1.27, 4.9, 40, 1, true), force, 0, 2.45)
    }
    stage.solids
      .filter((o) => o.moving)
      .forEach(({ p, size: [x, y, z] }) => {
        const lift = this.group(p)
        rounded(lift, [0, 0, 0], [x, y, z], blue, 0.1)
        rounded(lift, [0, y * 0.32, 0], [x + 0.03, 0.045, z + 0.03], lamp(cyan))
        for (const k of [-1, 1]) rounded(lift, [k * x * 0.36, y / 2, 0], [0.17, 0.024, z * 0.89], yellow)
        ring(lift, 0.38, 0.025, lamp(cyan), y / 2 + 0.01)
        this.platforms.push(lift)
      })
    for (const h of stage.hazards) {
      const mine = this.group(h.p)
      mesh(mine, new T.SphereGeometry(0.38, 24, 14), 0xb72842, 0, 0.4)
      ring(mine, 0.354, 0.057, navy, 0.4)
      ring(mine, 0.408, 0.018, lamp(red, 3), 0.4)
      mesh(mine, new T.SphereGeometry(0.135, 16, 10), lamp(red, 4), 0, 0.73)
      this.glow(mine, red, 1.55, 0.6, 0.58)
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * i) / 3
        mesh(
          mine,
          new T.ConeGeometry(0.096, 0.22, 10),
          navy,
          0.32 * Math.sin(a),
          0.56,
          0.32 * Math.cos(a),
        ).rotation.set(0.98, a, 0, 'YXZ')
      }
      this.hazards.push(mine)
    }
    if (stage.cube && stage.plate) {
      this.root.add(this.cube)
      rounded(this.cube, [0, 0.375, 0], [0.75, 0.75, 0.75], 0xff9932, 0.085)
      for (let i = 0; i < 4; i++) {
        const g = new T.Group()
        this.cube.add(g)
        g.rotation.y = i * half
        rounded(g, [0, 0.375, 0.365], [0.61, 0.6, 0.05], navy)
        const arc = mesh(g, new T.TorusGeometry(0.155, 0.052, 8, 18, Math.PI), lamp(cyan), 0, 0.32, 0.405)
        arc.rotation.z = Math.PI
        for (const k of [-1, 1]) rounded(g, [k * 0.155, 0.412, 0.406], [0.1, 0.19, 0.07], lamp(cyan))
      }
      const plate = this.group(stage.plate)
      rounded(plate, [0, 0.028, 0], [1.46, 0.05, 1.46], navy)
      ring(plate, 0.58, 0.04, this.pad, 0.059)
      ring(plate, 0.36, 0.024, this.pad, 0.059)
    }
    for (const pos of stage.switches) {
      const g = this.group(pos),
        signal = lamp(red)
      this.marks.push(signal)
      mesh(g, new T.CylinderGeometry(0.37, 0.48, 0.18, 24), navy, 0, 0.09)
      ring(g, 0.38, 0.037, signal, 0.17)
      mesh(g, new T.CylinderGeometry(0.27, 0.3, 0.2, 24), signal, 0, 0.29)
      rounded(g, [0, 0.4, 0], [0.32, 0.036, 0.078], 0xffffff)
      rounded(g, [0, 0.4, 0], [0.078, 0.036, 0.32], 0xffffff)
      // Each switch fires an independent toaster lever on the island.
      const side = pos[0] < 0 ? -1 : 1
      const appliance = this.group([pos[0] + side * 0.79, pos[1], pos[2] - 0.27])
      rounded(appliance, [0, 0.32, 0], [0.83, 0.64, 0.65], 0x78c9b9, 0.14)
      rounded(appliance, [0, 0.07, 0], [0.86, 0.115, 0.67], navy)
      rounded(appliance, [0, 0.62, 0], [0.65, 0.06, 0.31], 0x172747)
      rounded(appliance, [-0.16, 0.26, 0.324], [0.2, 0.07, 0.046], signal)
      mesh(appliance, new T.CylinderGeometry(0.086, 0.086, 0.055, 12), navy, 0.202, 0.26, 0.334).rotation.x =
        half
      const bread = new T.Group()
      appliance.add(bread)
      rounded(bread, [0, 0, 0], [0.53, 0.52, 0.105], 0xbb6329, 0.052)
      rounded(bread, [0, 0, 0.055], [0.45, 0.43, 0.011], 0xffd59b, 0.045)
      this.bread.push(bread)
    }
    for (const { kind } of stage.enemies) {
      const r = kind === 'boss' ? 2.65 : kind === 'mini' ? 2.05 : 1.25
      const g = this.group([0, 0, 0])
      ring(g, r, 0.034, lamp(red))
      const m = new T.MeshBasicMaterial({
        color: red,
        transparent: true,
        opacity: 0.23,
        depthWrite: false,
        side: T.DoubleSide,
      })
      mesh(g, new T.CircleGeometry(r, 48), m).rotation.x = -half
      this.aim.push(g)
    }
    for (const x of [-0.065, 0.065]) {
      const g = this.group([x, 0.27, -0.2])
      mesh(g, new T.ConeGeometry(0.044, 0.4, 10), lamp(cyan, 3), 0, -0.19).rotation.x = Math.PI
      this.glow(g, cyan, 0.52, 0.85, -0.13)
      this.jet.push(g)
    }
    for (let i = 0; i < stage.enemies.length + 2; i++) {
      const shadow = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({ map: this.grad, color: 0x31182a, transparent: true, depthWrite: false }),
      )
      shadow.rotation.x = -half
      this.shadows.push(shadow)
      this.root.add(shadow)
    }
    for (let i = 0; i < 9; i++) {
      const model = new T.Mesh(
        new T.RingGeometry(0.965, 1, 64),
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide }),
      )
      model.rotation.x = -half
      model.visible = false
      this.root.add(model)
      this.pulses.push({ model, age: 0, life: 0, size: 0 })
    }
  }
  private group(p: V) {
    const g = new T.Group()
    g.position.set(...p)
    this.root.add(g)
    return g
  }
  private glow(g: T.Object3D, color: number, size: number, opacity: number, height = 0) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        color,
        map: this.grad,
        transparent: true,
        blending: T.AdditiveBlending,
        opacity,
        depthWrite: false,
      }),
    )
    sprite.position.y = height
    sprite.scale.setScalar(size)
    g.add(sprite)
  }
  emit({ kind, p, value }: Fx) {
    const danger = kind === 'hit' || kind === 'blast'
    const color = danger ? red : kind === 'pickup' || kind === 'win' || kind === 'enemyHit' ? yellow : cyan
    if (['pulse', 'scan', 'blast', 'land', 'switch', 'pickup'].includes(kind)) {
      const q = this.pulses[this.cursor++ % this.pulses.length]
      q.age = 0
      q.life = kind === 'scan' ? 1.2 : 0.42
      q.size = kind === 'blast' || kind === 'pulse' || kind === 'scan' ? value || 3 : 0.74
      q.model.visible = true
      q.model.position.set(...p)
      q.model.position.y += kind === 'pulse' ? 0.43 : 0.075
      q.model.material.color.set(color).multiplyScalar(3)
    }
    const n = kind === 'win' ? 70 : kind === 'pickup' || kind === 'enemyHit' ? 20 : 8
    for (let i = 0; i < n; i++) {
      const j = this.count++ % this.sparksData.length
      const d = this.sparksData[j],
        r = Math.random() * Math.PI * 2
      d.p.set(...p)
      d.p.y += kind === 'land' ? 0 : 0.45
      d.vel.set(Math.sin(r) * 1.55, Math.random() * 3.3, Math.cos(r) * 1.55)
      d.life = 0.18 + Math.random() * 0.39
      this.sparks.setColorAt(j, new T.Color(color))
    }
    this.sparks.instanceColor!.needsUpdate = true
  }
  update(sim: Simulation, t: number, dt: number) {
    this.cells.forEach((g, i) => {
      g.visible = !sim.collected[i]
      g.rotation.y = 0.42 * Math.sin(t * 2.6 + i)
      g.rotation.z = 0.15 * Math.sin(t * 1.9 + i)
      g.position.y = this.stage.cells[i][1] + 0.68 + 0.1 * Math.sin(t * 3 + i)
    })
    this.gate.color.set(sim.unlocked ? 0x4eff90 : red).multiplyScalar(2.1)
    if (this.feather) {
      this.feather.visible = !sim.solved
      this.feather.position.y = 1.95 + 0.096 * Math.sin(t * 2)
      this.feather.rotation.set(0.11, Math.sin(t * 1.85) * 0.9, -0.44)
    }
    if (this.grate && this.portal) {
      this.grate.position.y = T.MathUtils.damp(this.grate.position.y, sim.unlocked ? 2.17 : 0, 6, dt)
      this.portal.visible = sim.unlocked || sim.scanTime > 0
    }
    this.barrier.visible = !sim.unlocked
    this.marks.forEach((m, i) => m.color.set(sim.activated[i] ? 0x24ff7d : red).multiplyScalar(2))
    this.bread.forEach((bread, i) => {
      bread.position.y = T.MathUtils.damp(bread.position.y, sim.activated[i] ? 0.842 : 0.43, 13, dt)
    })
    this.pad.color.set(sim.solved ? 0x37ff8c : cyan).multiplyScalar(2)
    if (sim.cube) this.cube.position.set(...sim.cube)
    this.platforms.forEach((g, i) => g.position.set(...sim.moving[i]))
    this.hazards.forEach((g, i) => {
      g.position.set(...sim.hazards[i])
      g.rotation.y = t * 3
    })
    this.aim.forEach((g, i) => {
      const f = sim.foes[i]
      g.visible = f.state === 'windup'
      g.position.set(...f.p)
      g.position.y += 0.048
    })
    this.beam.visible = !!(sim.cube && ['grabbing', 'pushing', 'pulling'].includes(sim.state))
    if (this.beam.visible) {
      const a = new T.Vector3(...sim.p)
      a.y += 0.42
      const b = this.cube.position.clone()
      b.y += 0.38
      this.beam.scale.y = a.distanceTo(b)
      this.beam.position.lerpVectors(a, b, 0.5)
      this.beam.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize())
    }
    this.jet.forEach((g, i) => {
      g.visible = sim.state === 'jetpack'
      g.position
        .set(i ? 0.065 : -0.065, 0.275, -0.202)
        .applyAxisAngle(new T.Vector3(0, 1, 0), sim.yaw)
        .add(new T.Vector3(...sim.p))
      g.scale.y = 0.93 + 0.1 * Math.sin(60 * t)
    })
    this.shadows.forEach((m, i) => {
      const p = i === 0 ? sim.p : i === 1 ? sim.cube : sim.foes[i - 2].hp ? sim.foes[i - 2].p : null
      m.visible = !!p
      if (!p) return
      let ground = 0,
        k = 0
      for (const { p: center, size: s, moving } of this.stage.solids) {
        const c = moving ? sim.moving[k++] : center
        const top = c[1] + s[1] * 0.5
        if (
          top > ground &&
          top <= p[1] + 0.16 &&
          Math.abs(p[0] - c[0]) < s[0] / 2 &&
          Math.abs(p[2] - c[2]) < s[2] / 2
        )
          ground = top
      }
      m.position.set(p[0], ground + 0.04, p[2])
      m.material.opacity = Math.max(0.32, 0.8 - (p[1] - ground) * 0.21)
      m.scale.setScalar(i === 1 ? 1.5 : 1.22)
    })
    for (const q of this.pulses)
      if (q.model.visible) {
        const u = (q.age += dt) / q.life
        q.model.visible = u < 1
        q.model.material.opacity = 1 - u
        q.model.scale.setScalar(q.size * (1 - (1 - u) ** 2))
      }
    let active = false
    this.sparksData.forEach((s, i) => {
      if (s.life <= 0) return
      active = true
      s.life -= dt
      s.vel.y -= dt * 7
      s.p.addScaledVector(s.vel, dt)
      this.stamp.position.copy(s.p)
      this.stamp.scale.setScalar(Math.max(0, s.life * 2.35))
      this.stamp.rotation.y = s.life * 10
      this.stamp.updateMatrix()
      this.sparks.setMatrixAt(i, this.stamp.matrix)
    })
    this.sparks.visible = active
    if (active) this.sparks.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.root.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Sprite) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    this.sparks.dispose()
    this.grad.dispose()
    this.root.removeFromParent()
  }
}
