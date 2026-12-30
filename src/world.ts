import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Stage, V } from './contracts'

const pi = Math.PI
const cream = 0xffedcd,
  oak = 0xc1854c,
  honey = 0xffb63f,
  red = 0xed5745,
  teal = 0x34a7a3,
  denim = 0x346190
const rainbow = [red, honey, teal, denim, 0xd4709d, 0x8c79ce, 0x90b64c]
const url = (file: string) => import.meta.env.BASE_URL + 'world/' + file

/** The Pascal source uses metres. Furnishings keep their local coordinates. One game unit is 22 cm. */
export async function createWorld(id: number, renderer?: T.WebGLRenderer) {
  const texLoader = new T.TextureLoader()
  const basis =
    renderer && typeof Worker !== 'undefined'
      ? new KTX2Loader().setTranscoderPath(url('basis/')).setWorkerLimit(1).detectSupport(renderer)
      : null
  const texture = async (name: string) => {
    if (basis) {
      try {
        return await basis.loadAsync(url(name + '.ktx2'))
      } catch (error) {
        console.warn('Using JPEG for ' + name, error)
      }
    }
    return texLoader.loadAsync(url(name + '.jpg'))
  }
  const [kit, wood, normal] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url('room' + id + '.glb')),
    texture('floor'),
    texture('normal'),
  ]).finally(() => basis?.dispose())
  return compose(id, kit.scene, wood, normal)
}

/** Generate exactly the physics data used by a rendered room, without requiring WebGL or the DOM. */
export function stageData(id: number): Stage {
  return compose(id).stage
}

function compose(id: number, kit: T.Group | null = null, wood = new T.Texture(), normal = new T.Texture()) {
  const stage: Stage = {
    id,
    spawn: [0, 0, 6],
    solids: [],
    cells: [],
    exit: [0, 0, -10],
    enemies: [],
    hazards: [],
    switches: [],
  }
  const root = new T.Group()
  root.name = 'Room ' + id
  const outdoors = id === 5
  let seed = 23 * id
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  wood.colorSpace = T.SRGBColorSpace
  for (const t of [wood, normal]) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = 4
  }
  const updates: ((t: number) => void)[] = []
  const hit = (x: number, y: number, z: number, w: number, h: number, d: number, ice = false) =>
    stage.solids.push({ p: [x, y + h / 2, z], size: [w, h, d], ice })
  const lift = (p: V, moving: V) => stage.solids.push({ p, size: [2.2, 0.28, 2.2], moving })
  function material(map: T.Texture | null = null, roughness = 0.74) {
    return new T.MeshStandardMaterial({ vertexColors: true, roughness, map })
  }
  const flat = material(),
    timber = material(wood, 0.59),
    walls = material()
  timber.normalMap = normal
  timber.normalScale.set(0.23, 0.23)
  const glass = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const shine = new T.MeshBasicMaterial({ color: 0xffd68b })
  shine.color.multiplyScalar(3)
  const batches = new Map<T.Material, T.BufferGeometry[]>()
  const templates = new Map<string, T.BufferGeometry>()
  function shape(key: string, create: () => T.BufferGeometry) {
    if (!templates.has(key)) {
      const source = create()
      const geo = source.index ? source.toNonIndexed() : source
      if (geo !== source) source.dispose()
      templates.set(key, geo)
    }
    return templates.get(key)!.clone()
  }
  function draw(g: T.BufferGeometry, p: V, size: V, c: number, m: T.Material = flat, rot: V = [0, 0, 0]) {
    g.scale(...size)
      .applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot, 'YXZ')))
      .translate(...p)
    const pos = g.getAttribute('position'),
      co = new T.Color(c)
    const colors = new Float32Array(pos.count * 3)
    const uv = g.getAttribute('uv')
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      const v = m === walls ? 0.6 + 0.4 * Math.min(1, y / 7) : 1
      colors[i * 3] = co.r * v
      colors[i * 3 + 1] = co.g * v
      colors[i * 3 + 2] = co.b * v
      if (m === timber)
        uv.setXY(i, (uv.getX(i) * size[0]) / 5.7 + p[0] * 0.41, (uv.getY(i) * size[2]) / 5.7 + p[2] * 0.47)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    if (!batches.has(m)) batches.set(m, [])
    batches.get(m)!.push(g)
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    m: T.Material = flat,
    r = 0,
    rot: V = [0, 0, 0],
  ) {
    if (!kit) return
    const g = r
      ? shape([w, h, d, r].join(), () => new RoundedBoxGeometry(w, h, d, 1, r))
      : shape('box', () => new T.BoxGeometry())
    draw(g, [x, y, z], r ? [1, 1, 1] : [w, h, d], c, m, rot)
  }
  function bulb(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    m: T.Material = flat,
    rot: V = [0, 0, 0],
  ) {
    if (!kit) return
    draw(
      shape('bulb', () => new T.SphereGeometry(0.5, 12, 8)),
      [x, y, z],
      [w, h, d],
      c,
      m,
      rot,
    )
  }
  function rod(p: V, q: V, r: number, c: number, m: T.Material = flat, r2 = r) {
    if (!kit) return
    const a = new T.Vector3(...p),
      b = new T.Vector3(...q),
      dir = b.clone().sub(a)
    const g = shape('rod' + r2 / r, () => new T.CylinderGeometry(r2 / r, 1, 1, 12))
    g.scale(r, dir.length(), r).applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()),
    )
    draw(g, a.lerp(b, 0.5).toArray(), [1, 1, 1], c, m)
  }
  function star(
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    m: T.Material = flat,
    spin = 0,
    ground = false,
  ) {
    if (!kit) return
    const g = shape('star', () => {
      const s = new T.Shape()
      for (let i = 0; i < 10; i++) {
        const a = pi * 0.2 * i,
          t = i % 2 ? 0.48 : 1
        s[i ? 'lineTo' : 'moveTo'](-Math.sin(a) * t, Math.cos(a) * t)
      }
      s.closePath()
      return new T.ShapeGeometry(s)
    })
    draw(g, [x, y, z], [r, r, r], c, m, [ground ? -pi / 2 : 0, 0, spin])
  }
  function radial(color: string) {
    if (!kit) return new T.Texture()
    const cv = document.createElement('canvas')
    cv.width = cv.height = 128
    const ctx = cv.getContext('2d')!,
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, color)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    return new T.CanvasTexture(cv)
  }
  const shade = new T.MeshBasicMaterial({
    transparent: true,
    map: radial('rgba(38,10,6,.68)'),
    depthWrite: false,
  })
  function shadow(x: number, z: number, w: number, d: number, y = 0.025) {
    if (!kit) return
    draw(
      shape('plane', () => new T.PlaneGeometry()),
      [x, y, z],
      [w * 1.55, d * 1.55, 1],
      0xffffff,
      shade,
      [-pi / 2, 0, 0],
    )
  }
  function item(n: number, x: number, y: number, z: number, s: number | V = 4.5, yaw = 0) {
    if (!kit) return new T.Group()
    const child = kit.getObjectByName('item' + n)
    if (!child) throw Error('Missing furniture ' + n)
    const pivot = new T.Group()
    pivot.add(child.clone())
    pivot.position.set(x, y, z)
    if (typeof s === 'number') pivot.scale.setScalar(s)
    else pivot.scale.set(...s)
    pivot.rotation.y = yaw
    pivot.traverse((m) => {
      m.castShadow = n !== 0
      m.receiveShadow = true
    })
    root.add(pivot)
    return pivot
  }
  function plant(x: number, z: number, s = 4.5) {
    item(1917, x, 0, z, s)
    shadow(x, z, s * 0.38, s * 0.37)
    hit(x, 0, z, s * 0.29, s * 0.52, s * 0.29)
  }
  function book(x: number, y: number, z: number, w: number, h: number, d: number, c: number, yaw = 0) {
    const rot: V = [0, yaw, 0]
    box(x, y + h * 0.5, z, w - 0.045, h - 0.062, d - 0.07, 0xffe6b2, flat, 0.025, rot)
    for (const k of [0.025, h - 0.025]) box(x, y + k, z, w, 0.05, d, c, flat, 0.023, rot)
    const dx = (Math.cos(yaw) * (w - 0.08)) / 2,
      dz = (-Math.sin(yaw) * (w - 0.08)) / 2
    box(x - dx, y + h * 0.5, z - dz, 0.13, h, d, c, flat, 0.06, rot)
    box(
      x + Math.sin(yaw) * d * 0.29,
      y + h - 0.001,
      z + Math.cos(yaw) * d * 0.29,
      w * 0.75,
      0.009,
      0.035,
      honey,
      flat,
      0,
      rot,
    )
    star(x, y + h + 0.006, z, 0.3, honey, flat, -yaw, true)
  }
  function books(x: number, z: number, w: number, h: number, d: number, n: number, s = 0) {
    shadow(x, z, w, d)
    hit(x, 0, z, w, h, d)
    for (let i = 0; i < n; i++)
      book(x, (h * i) / n, z, w, h / n, d, rainbow[(s + i) % 7], (rand() - 0.5) * 0.12)
  }
  function toy(x: number, y: number, z: number, s: number, c: number) {
    box(x, y + s / 2, z, s, s, s, cream, flat, 0.07)
    for (let i = 0; i < 4; i++) {
      const a = pi * 0.5 * i,
        b = Math.sin(a),
        v = Math.cos(a)
      const r: V = [0, a, 0]
      box(x + s * b * 0.49, y + s / 2, z + s * v * 0.49, s * 0.88, 0.88 * s, 0.04, c, flat, 0.02, r)
      if (i === 0) star(x, y + s / 2, z + s * 0.49 + 0.025, s * 0.38, cream)
      else bulb(x + s * b * 0.49, y + s / 2, z + s * v * 0.49, s * 0.53, s * 0.53, 0.08, cream, flat, r)
    }
    box(x, y + s, z, s * 0.88, 0.018, s * 0.88, c, flat, 0.009)
    star(x, y + s + 0.015, z, s * 0.35, cream, flat, 0, true)
    hit(x, y, z, s, s, s)
    shadow(x, z, s, s, y + 0.022)
  }
  function lights(x1: number, x2: number, z: number, y: number, n: number) {
    let a: V = [x1, y, z]
    for (let i = 1; i <= n; i++) {
      const u = i / n,
        b: V = [T.MathUtils.lerp(x1, x2, u), y - Math.abs(Math.sin(u * pi * 3)) * 1.25, z]
      rod(a, b, 0.023, 0x554945)
      rod(b, [b[0], b[1] - 0.16, z], 0.054, 0x594a3a)
      bulb(b[0], b[1] - 0.23, z, 0.2, 0.26, 0.2, 0xffffff, shine)
      a = b
    }
  }

  const X = outdoors ? 15 : 10.5,
    Z = outdoors ? 19 : 14
  hit(0, -0.5, 0, 2 * X, 0.5, 2 * Z)
  for (const sign of [-1, 1]) {
    hit(sign * (X + 0.25), 0, 0, 0.5, 15, 2 * Z + 0.5)
    hit(0, 0, sign * (Z + 0.25), X * 2 + 0.5, 15, 0.5)
  }
  if (!outdoors) {
    const accent = [0, 0x5881ab, 0x698d82, 0xd99865, 0x6098a2][id]
    // West-facing sash window with a painted sky and distant treetops.
    box(0, 6.7, -Z - 0.11, X * 2 + 0.5, 13.4, 0.22, accent, walls)
    box(0, 6.7, Z + 0.11, X * 2 + 0.5, 13.4, 0.22, 0xffeacf, walls)
    box(X + 0.1, 6.7, 0, 0.2, 13.4, 2 * Z, 0xffe4c6, walls)
    for (const z of [-10.5, 10.5]) box(-X - 0.1, 6.7, z, 0.2, 13.4, 7, 0xffe9ce, walls)
    for (const y of [1.35, 12.05]) box(-X - 0.1, y, 0, 0.2, 2.7, 14, 0xffe9ce, walls)
    box(-X - 0.5, 6.7, 0, 0.1, 8.8, 15, 0xe1f7ff, glass)
    for (let i = 0; i < 32; i++)
      bulb(-X - 0.38, 2.85 + rand() * 2, rand() * 14 - 7, 0.18, 2, 2.5, i % 2 ? 0xbdcd85 : 0xd1e29f, glass)
    for (const z of [-7, -3.5, 0, 3.5, 7]) box(-X + 0.02, 6.7, z, 0.23, 8.4, 0.18, cream)
    for (const y of [2.7, 6.6, 10.7]) box(-X + 0.02, y, 0, 0.24, 0.18, 14.2, cream)
    box(-X + 0.1, 2.6, 0, 0.6, 0.25, 14.7, cream, flat, 0.06)
    box(0, 13.48, 0, 2 * X, 0.16, 2 * Z, 0xfff5e4, walls)
    for (const sign of [-1, 1]) {
      for (const [y, h, c] of [
        [0.23, 0.46, cream],
        [0.48, 0.06, oak],
        [13.17, 0.45, cream],
        [12.87, 0.1, cream],
      ]) {
        box(sign * (X - 0.067), y, 0, 0.134, h, 2 * Z, c)
        box(0, y, sign * (Z - 0.067), 2 * X, h, 0.135, c)
      }
    }
    // Base moulding, slats, bedroom door.
    box(0, 4.7, Z - 0.12, 4.7, 9.4, 0.25, oak, flat, 0.08)
    box(0, 4.52, Z - 0.3, 4.35, 9, 0.16, 0xe4c58e, flat, 0.06)
    for (const y of [2.4, 6.7]) box(0, y, Z - 0.42, 3.55, 3.5, 0.16, cream, flat, 0.06)
    bulb(-1.75, 4.55, Z - 0.6, 0.47, 0.47, 0.47, honey)
    hit(0, 0, Z - 0.24, 4.7, 9.4, 0.48)
    for (let i = -16; i <= 16; i++) box(i * 0.63, 1.3, -Z + 0.04, 0.09, 2.3, 0.07, cream)
    box(0, 2.5, -Z + 0.08, 2 * X, 0.15, 0.16, cream)
    for (let i = 0; i < 28; i++)
      for (let k = 0; k < 4; k++) {
        const x = -X + (k + 0.5) * 7 - (i % 3) * 2.34
        const w = Math.min(X, x + 3.5) - Math.max(-X, x - 3.5)
        if (w > 0.02)
          box(
            Math.max(-X, x - 3.5) + w / 2,
            -0.035,
            i - 13.5,
            w - 0.013,
            0.07,
            0.99,
            0xffc588 + Math.floor(rand() * 3) * 0x000605,
            timber,
          )
      }
    box(0, -0.073, 0, X * 2, 0.11, 2 * Z, 0x855b3f)
  }

  if (id === 1) {
    // Orbit Lab Bedroom — books to climbing shelves to the launch loft.
    stage.cells = [
      [-1.3, 1, 2.1],
      [-0.5, 2.2, -1.5],
      [2.5, 4.52, -5.8],
    ]
    stage.exit = [-1, 0, -10.65]
    item(3310, 0, 0.003, 4.9, [5.5, 1, 5.6])
    for (let i = 0; i < 19; i++) {
      const a = (i * 2 * pi) / 19
      star(Math.cos(a) * 3.87, 0.025, 4.9 + Math.sin(a) * 2.89, 0.145, cream, flat, a, true)
    }
    books(-1.3, 2.1, 2.45, 1, 1.9, 3, 0)
    item(3349, 0.25, 0, -1.5, [3, 2.7, 5.55])
    for (let i = 0; i < 4; i++) hit(-2 + i * 1.5, 0, -1.5, 1.5, 1.226 + i * 0.972, 2)
    shadow(0.25, -1.5, 6, 2)
    item(2865, 2.5, 0, -7.45, [4.2, 3.6, 4.18])
    item(3528, 2.5, 0, -7.45, 4.14)
    hit(2.5, 0, -7.3, 4.46, 4.52, 8.35)
    hit(2.5, 4.52, -11.81, 4.74, 1.25, 0.44)
    shadow(2.5, -7.45, 5, 9)
    item(2372, 3.5, 7.4, -Z + 0.1, 5.7)
    item(2396, -5.8, 4.6, -Z + 0.12, 4.3)
    item(2360, -X + 0.31, 2.47, 0, [5.1, 5.1, 5.1], pi / 2)
    item(2410, -1, 13.4, 0, 5)
    item(3011, 8.15, 0, -12.36, 4.85)
    hit(8.15, 0, -12.36, 4, 9.99, 3.1)
    shadow(8.15, -12.36, 4, 3)
    item(2977, -8.79, 0, -7.82, 4.46, pi / 2)
    hit(-8.79, 0, -7.82, 2.85, 3.4, 4.82)
    shadow(-8.79, -7.82, 3, 5)
    item(3262, -6.23, 0, -7.82, 4.2, -pi / 2)
    hit(-6.23, 0, -7.82, 2.2, 2, 2.2)
    shadow(-6.23, -7.82, 2.5, 2.5)
    item(3546, -8.19, 0, -2.1, 4.2, -1.2)
    shadow(-8.19, -2.1, 2, 3)
    hit(-8.19, 0, -2.1, 1.8, 3, 1.7)
    item(3191, -4.65, 0, 0.65, 3.7, 0.34)
    shadow(-4.65, 0.65, 2.8, 1.65)
    hit(-4.65, 0, 0.65, 1.52, 2.6, 1.35)
    item(3203, 5.8, 0, 0.33, 3.9, -0.44)
    shadow(5.8, 0.33, 2.3, 1.25)
    hit(5.8, 0, 0.33, 1.93, 2.5, 1.15)
    item(3224, 4.7, 0, 4.6, 3.65, -0.4)
    shadow(4.7, 4.6, 2, 2)
    hit(4.7, 0, 4.6, 1.7, 1.6, 1.6)
    item(3182, 7, 0, 8.3, 4.1, -0.41)
    shadow(7, 8.3, 3, 3)
    hit(7, 0, 8.3, 2.6, 2, 2.7)
    plant(-9, 10)
    for (let i = 0; i < 2; i++) toy(-4.6 + i * 1.1, 0, 5.1, 1, rainbow[i])
    toy(-4.07, 1, 5.1, 1, denim)
    toy(3.2, 0, 2.4, 1.16, honey)
    toy(4.4, 0, 2.4, 1.16, teal)
    toy(3.77, 1.16, 2.4, 1.16, red)
    for (let i = 0; i < 56; i++) {
      const x = rand() * 20 - 10,
        y = 3.4 + rand() * 9
      if (y > 10.7 || y < 7.3 || x < 1 || x > 6)
        star(x, y, -Z + 0.022, 0.05 + rand() * 0.16, 0xfaecaf, glass, i)
    }
    lights(-10, 10, -Z + 0.52, 11.95, 33)
    // Hand-painted wall mural on the reading side.
    for (let i = 0; i < 14; i++) {
      const z = -10 + i * 1.64
      bulb(X - 0.075, 3.8 + 3.1 * Math.sin(i * 0.52) + 3, z, 0.07, 0.85, 0.85, rainbow[i % 7])
    }
  }
  if (id === 2) {
    // Apricot lounge: cross the table and couch, find the service grille.
    stage.cells = [
      [0, 1.48, 2],
      [1.25, 1.97, -3.7],
      [-1.85, 1.54, -8.7],
    ]
    stage.exit = [2.5, 0, -11.85]
    stage.enemies = [
      { p: [-1.7, 0, 3.7], kind: 'enemy', patrol: 1.6 },
      { p: [2.8, 0, -9.1], kind: 'enemy', patrol: 1.55 },
    ]
    stage.hazards = [
      { p: [1, 1.48, 1.5], offset: [1.5, 0, 0] },
      { p: [0, 1.97, -3.45], offset: [2.8, 0, 0] },
    ]
    lift([-0.9, 1.47, -0.85], [1.35, 0, 0])
    item(2031, 0.2, 0.002, 1, [4.4, 0.75, 5])
    item(1243, 0, 0, 2, 4.33)
    hit(0, 0, 2, 5.8, 1.48, 3.2)
    shadow(0, 2, 6, 3.2)
    item(1221, 0, 0, -4.48, [3.51, 4.63, 4.8])
    hit(0, 0, -4.48, 13.14, 1.97, 4.67)
    hit(0, 1.97, -5.92, 13.14, 1.85, 1.74)
    for (const sign of [-1, 1]) {
      hit(6.12 * sign, 1.97, -4.19, 0.91, 1.05, 4.03)
      hit(3.85 * sign, 1.97, -4.58, 1.37, 1.53, 0.56)
    }
    shadow(0, -4.48, 14, 5.1)
    item(3408, -1.85, 0, -8.7, 4.16)
    hit(-1.85, 0, -8.7, 1.83, 1.54, 1.83)
    shadow(-1.85, -8.7, 2.3, 2.3)
    item(3416, -4.4, 0, 3.3)
    hit(-4.4, 0, 3.3, 1.84, 1.62, 1.84)
    shadow(-4.4, 3.3, 2, 2)
    item(1896, -3.88, 0, -12.7, 4.57)
    hit(-3.88, 0, -12.7, 10, 6.6, 2.25)
    shadow(-3.88, -12.7, 10, 2.25)
    item(1497, 7.1, 0, -12.58, 4.5)
    hit(7.1, 0, -12.58, 6, 10.7, 2.34)
    shadow(7.1, -12.58, 6, 2.34)
    item(3372, 9.35, 0, 3.3, 4.3, -pi / 2)
    hit(9.35, 0, 3.3, 1.55, 6.58, 9.5)
    shadow(9.35, 3.3, 2, 9.5)
    item(3444, -7.4, 0, 7, 4.65, pi * 0.74)
    hit(-7.4, 0, 7, 3.7, 3.4, 3.6)
    shadow(-7.4, 7, 4, 4)
    item(2341, 5.32, 0, 3.9, 3.5, -0.24)
    hit(5.32, 0, 3.9, 3.38, 1, 2.75)
    shadow(5.32, 3.9, 4, 3)
    item(3424, -8.6, 0, 3.1)
    hit(-8.6, 0, 3.1, 1.1, 5, 1.1)
    shadow(-8.6, 3.1, 1.8, 1.8)
    plant(8.5, -7.65, 6)
    plant(-9, -6, 5.3)
    item(107, 0.5, 13.4, -4.5, 6)
    for (const z of [1.6, 3.4]) toy(5.9, 0, z - 3.5, 1, red)
    for (let i = 0; i < 5; i++) box(2.5, 0.31 + i * 0.32, -13.81, 2.1, 0.16, 0.2, 0x677b7c, flat, 0.05)
    box(2.5, 1.05, -13.89, 2.4, 2.1, 0.16, 0x354359, flat, 0.07)
    lights(-9.8, 3, -13.25, 9.6, 21)
  }

  if (id === 3) {
    // Family table: a chair is the first rung. The magnet puzzle is at floor level.
    stage.cells = [
      [0, 1.99, 2.7],
      [1.39, 3.38, -1.95],
      [-1.17, 3.38, -5.95],
    ]
    stage.exit = [0.15, 0, -12.16]
    stage.cube = [-0.6, 0, -9.07]
    stage.plate = [1.84, 0, -9.07]
    stage.enemies = [{ p: [-0.9, 3.38, -4.8], kind: 'enemy', patrol: 1.27 }]
    item(1271, 0, 0, -3.16, [4.5, 4.5, 4.85], pi / 2)
    hit(0, 2.95, -3.16, 5.23, 0.43, 10.35)
    hit(0.2, 3.38, -3.16, 1.12, 0.51, 1.12)
    for (const s of [-1, 1]) for (const f of [-1, 1]) hit(s * 2, 0, -3.16 + f * 4.52, 0.68, 3, 0.68)
    shadow(0, -3.16, 5.31, 10.6)
    item(2223, 0, 0.003, -3.16, [4.6, 0.85, 4.6])
    item(2209, -1.8, 3.38, -3.16, 3.7, pi / 2)
    for (let i = 0; i < 6; i++) {
      const sign = i % 2 === 0 ? 1 : -1,
        x = i === 0 ? 0 : sign * 3.74,
        z = i === 0 ? 2.97 : (i - 3) * 1.5 - 2.94
      const a = i === 0 ? pi / 2 : (-pi / 2) * sign
      item(1332, x, 0, z, 4.5, a)
      hit(x, 0, z, 2.14, 1.99, 2.14)
      hit(x - Math.sin(a) * 0.83, 1.99, z, 0.39, 2.11, 2.13)
      shadow(x, z, 2.2, 2.2)
    }
    item(89, 0, 13.4, -3.16, 5.6, pi * 0.5)
    item(2231, -5.34, 0, -12.65, 5)
    hit(-5.34, 0, -12.65, 5.23, 4.9, 2.15)
    shadow(-5.34, -12.65, 5.4, 2.35)
    item(48, -5.34, 6.09, -13.95, 5.6)
    item(2963, 6.06, 0, -12.8)
    hit(6.06, 0, -12.8, 6.7, 7.79, 1.74)
    shadow(6.06, -12.8, 6.9, 2)
    item(3444, 7.4, 0, 5, 4.4, -pi * 0.6)
    hit(7.4, 0, 5, 3.6, 3.6, 3.6)
    shadow(7.4, 5, 4, 4)
    for (const x of [-8.77, 8.77]) {
      item(3282, x, 0, -7.5, 6.7)
      shadow(x, -7.5, 2, 2)
      hit(x, 0, -7.5, 1.9, 3.65, 1.9)
    }
    books(-2.56, 2.5, 1.74, 0.89, 1.7, 3, 3)
    for (let i = 0; i < 8; i++) {
      const a = (pi * i) / 4
      const x = Math.cos(a) * 6.33,
        z = -3.16 + Math.sin(a) * 6.33
      star(x, 0.018, z, 0.21, 0xfff3d9, flat, a, true)
    }
  }
  if (id === 4) {
    // Coral kitchen. Steam and frost route across the island to the actuator fight.
    stage.cells = [
      [0, 1.12, 2.59],
      [-1.46, 3.84, -1.18],
      [2.23, 4.48, -3.34],
    ]
    stage.switches = [
      [-3.68, 3.84, -1.11],
      [4.03, 4.48, -3.4],
    ]
    stage.exit = [-2.9, 0, -10.41]
    stage.enemies = [{ p: [0.6, 0, -7.8], kind: 'mini', patrol: 1.91 }]
    stage.hazards = [
      { p: [0.25, 3.84, -1.3], offset: [1.33, 0, 0] },
      { p: [0, 0.06, -5.9], offset: [4, 0, 0] },
    ]
    item(950, 0, 0, -1, 4.2)
    shadow(0, -1.76, 10.12, 4.91)
    hit(-0.05, 0, -0.95, 10.1, 3.84, 2.79)
    hit(-0.05, 3.84, -3.41, 10.1, 0.64, 2.08)
    hit(-0.05, 0, -2.41, 10.1, 3.84, 0.12)
    for (const x of [-3.83, -1.88, 2.12, 4]) {
      item(1305, x, 0, 1.72, 4.13)
      hit(x, 0, 1.72, 1.71, 2.73, 1.57)
      shadow(x, 1.72, 1.75, 1.7)
    }
    lift([0, 2.46, 0.97], [0, 0.83, 0])
    // A tin of shortbread is a first step onto the stool.
    rod([0, 0, 2.59], [0, 1.06, 2.59], 0.81, red)
    rod([0, 1, 2.59], [0, 1.12, 2.59], 0.85, honey)
    rod([0, 0.17, 2.59], [0, 0.22, 2.59], 0.826, cream)
    star(0, 0.62, 3.405, 0.29, cream)
    shadow(0, 2.59, 1.9, 1.9)
    hit(0, 0, 2.59, 1.52, 1.12, 1.52)
    item(307, 4.5, 0, -12.72, 3.75)
    item(486, -4.55, 0, -12.72, 3.75)
    hit(0, 0, -12.68, 18.13, 3.43, 2.45)
    shadow(0, -12.73, 18, 2.3)
    item(840, 4.52, 5.45, -13.31, 4.1)
    hit(4.52, 5.45, -13.31, 6.56, 3.73, 1.49)
    for (const x of [-7.19, -1.56]) {
      item(937, x, 5.45, -13.31, 4.1)
      hit(x, 5.45, -13.31, 3.13, 3.73, 1.32)
    }
    item(626, 8.85, 0, -7.95, 4.46, -pi / 2)
    hit(8.85, 0, -7.95, 2.94, 10.2, 4.06)
    shadow(8.85, -7.95, 3.21, 4.3)
    item(61, 0, 13.4, -1, 5.94)
    item(2188, -7.05, 3.43, -12.74)
    item(2200, 0.63, 3.43, -12.77)
    plant(-8.39, -8.72)
    item(2209, -0.95, 4.48, -3.94, 2.13)
    const frost = material(null, 0.14)
    const iceColor = 0x8dddee
    box(0, 0.02, -7.48, 11.5, 0.063, 5.7, iceColor, frost, 0.03)
    hit(0, 0, -7.48, 11.5, 0.054, 5.7, true)
    for (let i = 0; i < 55; i++) {
      const x = rand() * 10.8 - 5.4,
        z = rand() * 5.1 - 10.03,
        s = 0.1 + 0.24 * rand()
      if (i % 4 === 0) star(x, 0.06, z, s, 0xedffff, frost, rand(), true)
      else bulb(x, 0.05, z, s * 0.49, 0.032, s * 0.32, 0xdbfafb, frost)
    }
    for (const s of [-1, 1]) {
      box(s * 5.72, 0.071, -7.48, 0.054, 0.02, 5.67, 0xc9f8ff, glass)
      for (let i = 0; i < 15; i++)
        box(s * 5.53, 0.064, -10.1 + i * 0.37, 0.12, 0.02, 0.17, 0xd4ffff, glass, 0, [0, 0.55 * s, 0])
    }
    for (let i = 0; i < 6; i++)
      for (let k = 0; k < 22; k++)
        box(
          k * 0.92 - 9.65 + (i % 2) * 0.46,
          3.51 + i * 0.45,
          -13.945,
          0.89,
          0.42,
          0.09,
          (i + k) % 3 ? 0xd6eee9 : 0xabcfc1,
        )
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3
      box(7.21 + Math.cos(a) * 0.04, 5.7 + Math.sin(a) * 0.98, -7.9, 0.04, 0.37, 0.37, rainbow[i], flat, 0.02)
    }
  }

  if (id === 5) {
    // The Acorn lookout overlooks the lawn. Reach it by the stepping logs and lift.
    stage.cells = [
      [-0.84, 1.09, 2.98],
      [-2.72, 4.46, -2.17],
      [3.97, 0.89, -5.89],
    ]
    stage.exit = [3.76, 0, -14.1]
    stage.enemies = [
      { p: [3.9, 0, -10.02], kind: 'boss', patrol: 2.34 },
      { p: [2.17, 0, -0.87], kind: 'enemy', patrol: 1.9 },
    ]
    stage.hazards = [{ p: [2.35, 0, -3.64], offset: [2.34, 0, 0] }]
    item(1386, -5.78, 0, -3.86, [3.38, 2.1, 3.38])
    hit(-5.78, 4.06, -3.86, 9.85, 0.4, 7.54)
    hit(-7.12, 4.46, -5.26, 6.17, 2.59, 4.03)
    hit(-5.73, 4.46, -0.28, 8.92, 1.6, 0.29)
    for (const x of [-10.21, -2.08]) for (const z of [-7.11, -0.65]) hit(x, 0, z, 0.6, 4.16, 0.61)
    hit(-2.95, 0, -0.56, 1.54, 4.3, 0.26)
    shadow(-5.8, -3.86, 10.4, 7.65)
    rod([-2.16, 0, -4.51], [-2.16, 4.08, -4.51], 0.37, 0x805132)
    hit(-2.16, 0, -4.51, 0.72, 4.08, 0.72)
    function stump(x: number, z: number, h: number, r: number) {
      rod([x, 0, z], [x, h - 0.07, z], r * 1.09, 0x965839, flat, r)
      rod([x, h - 0.08, z], [x, h, z], r, 0xe8ae6a, flat, r * 0.98)
      for (let i = 1; i <= 3; i++) {
        const ring = shape('tree-ring', () => new T.RingGeometry(0.957, 1, 26))
        draw(ring, [x, h + 0.003, z], [r * 0.226 * i, r * 0.214 * i, 1], 0xbe8345, flat, [-pi / 2, 0, 0])
      }
      for (let i = 0; i < 10; i++) {
        const a = i * pi * 0.2
        rod(
          [x + Math.cos(a) * r * 1.04, 0, z + Math.sin(a) * r * 1.04],
          [x + Math.cos(a) * r * 0.94, h * 0.91, z + Math.sin(a) * r * 0.94],
          0.106,
          i % 2 ? 0x7c4936 : 0x854233,
        )
      }
      hit(x, 0, z, r * 1.75, h, r * 1.75)
      shadow(x, z, r * 2.2, r * 2.2)
    }
    stump(-0.84, 2.98, 1.09, 1.1)
    stump(-2.6, 1.52, 2.44, 1.15)
    stump(3.97, -5.89, 0.89, 1.36)
    lift([0.55, 2.68, -1.65], [0, 1.05, 0])
    item(2142, 9.5, 0, 4.5, 3.6)
    shadow(9.5, 4.5, 7.3, 7.3)
    hit(9.5, 0, 4.5, 7.21, 0.53, 7.21)
    hit(8.7, 0.53, 4.07, 2.3, 0.9, 2.3)
    for (const s of [-1, 1]) {
      hit(9.5, 0, 4.5 + s * 3.42, 7.21, 0.859, 0.36)
      hit(9.5 + s * 3.42, 0, 4.5, 0.36, 0.859, 7.21)
    }
    item(1408, -8.71, 0, 6.22, 3.74)
    shadow(-8.71, 6.22, 9.8, 5.8)
    hit(-8.71, 1.51, 6.22, 2.5, 0.33, 1.2)
    item(1232, -7.7, 0, 15, 4.4, pi)
    hit(-7.7, 0, 15, 10.2, 3.61, 4.15)
    shadow(-7.7, 15, 10.5, 4.55)
    item(2108, 7.58, 0, 14.04, 4)
    hit(7.58, 0, 14.04, 4, 3, 4)
    shadow(7.58, 14.04, 8, 8)
    item(2130, -11.75, 0, -12.51, 4.25, 0.64)
    hit(-11.75, 0, -12.51, 4.21, 4.5, 2.58)
    shadow(-11.75, -12.51, 5, 3)
    item(0, 1, -1.245, 46.46, 4.36, pi)
    for (let i = 0; i < 5; i++) {
      const x = Math.sin(i) * 1.38,
        z = i * 2 + 8
      item(1546, x, -0.06, z, 3.64, 0.1 * Math.sin(i))
      hit(x, 0, z, 2.94, 0.172, 1.54)
      if (i % 2 === 0) item(2003, x + 2.64, 0, z, 3.5)
    }
    for (const a of [pi / 2, -pi / 2, pi]) {
      const dist = a === pi ? 19.2 : 15.2
      const width = a === pi ? 31 : 39
      const dx = Math.sin(a),
        dz = Math.cos(a)
      for (let k = 0; k < width; k++) {
        const x = dx * dist + dz * (k - width / 2),
          z = dz * dist - dx * (k - width / 2)
        box(x, 2.81, z, 0.93, 5.62, 0.19, k % 2 ? 0xaf744e : 0xc58956, flat, 0.07, [0, a, 0])
      }
      for (const y of [0.7, 4.99])
        box(dx * dist, y, dz * dist, width, 0.22, 0.33, 0x855131, flat, 0, [0, a, 0])
    }
    box(0, -0.1, 0, 102, 0.2, 102, 0x8ebb64, timber)
    for (const x of [-13, 13]) {
      item(1959, x, 0, -6.2, 2.19, pi / 2)
      for (let k = 0; k < 4; k++) item(2003, x * 0.894, 0, -14 + k * 8, 4)
    }
    lights(-14, 14, -17.32, 5.9, 28)
  }
  if (outdoors) {
    // Wind animates the grass and canopies on the GPU. Both foliage LODs are local to this room.
    const clock = { value: 0 }
    updates.push((t) => {
      clock.value = t
    })
    function wind(m: T.MeshStandardMaterial) {
      m.onBeforeCompile = (shader) => {
        shader.uniforms.toyTime = clock
        shader.vertexShader =
          'uniform float toyTime;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n' +
              'float breeze=sin(toyTime*1.67+instanceMatrix[3].x*.94+instanceMatrix[3].z*.74);\n' +
              'transformed.x+=breeze*.14*position.y*position.y;',
          )
      }
    }
    const leaf = new T.MeshStandardMaterial({ roughness: 0.78 })
    wind(leaf)
    const matrix = new T.Matrix4(),
      q = new T.Quaternion(),
      v = new T.Vector3(),
      size = new T.Vector3()
    function tree(x: number, z: number, h: number, r: number) {
      const inside = Math.abs(x) < 14 && Math.abs(z) < 18
      const woodColor = 0x875034
      rod([x, -0.15, z], [x + 0.77, h * 0.85, z], r, woodColor, flat, r * 0.56)
      if (inside) {
        shadow(x, z, r * 4, r * 4)
        hit(x + 0.29, 0, z, r * 1.88, h * 0.82, r * 1.88)
      }
      const clusters: { p: V; s: V; c: number }[] = []
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          dx = Math.cos(a),
          dz = Math.sin(a),
          l = (0.18 + 0.25 * rand()) * h
        const y = h * (1.03 - i * 0.046)
        const px = x + dx * l,
          pz = z + dz * l
        rod([x + 0.52, h * 0.54, z], [px, y, pz], r * 0.44, i % 2 ? 0x885237 : 0x965535, flat, r * 0.14)
        rod([x + dx * r * 1.39, 0.032, z + dz * r * 1.39], [x, r * 1.52, z], 0.12, woodColor, flat, r * 0.47)
        clusters.push({
          p: [px - x, y - h, pz - z],
          s: [h * 0.21, h * 0.18, h * 0.21],
          c: i < 4 ? 0x87b54a : 0x508b4b,
        })
        for (let k = 0; k < 8; k++) {
          const b = rand() * pi * 2
          clusters.push({
            p: [
              px - x + Math.cos(b) * h * 0.18,
              y - h + rand() * h * 0.16 - 0.08 * h,
              pz - z + Math.sin(b) * h * 0.18,
            ],
            s: [0.107 * h, 0.104 * h, 0.105 * h],
            c: rand() > 0.72 ? 0xafc848 : i < 4 ? 0x83ae42 : 0x549053,
          })
        }
      }
      if (!kit) return
      const lod = new T.LOD()
      lod.position.set(x, h, z)
      for (const resolution of [1, 0]) {
        const model = new T.IcosahedronGeometry(1, resolution)
        const positions = model.getAttribute('position')
        model.setAttribute('normal', positions.clone())
        const variants = resolution ? clusters : clusters.filter((_, i) => i % 9 === 0)
        const foliage = new T.InstancedMesh(model, leaf, variants.length)
        foliage.castShadow = inside
        foliage.receiveShadow = true
        variants.forEach((c, i) => {
          q.setFromEuler(new T.Euler(0.2 * rand(), i * 0.85, rand() * 0.19))
          foliage.setMatrixAt(
            i,
            matrix.compose(v.set(...c.p), q, size.set(...c.s).multiplyScalar(resolution ? 1 : 1.28)),
          )
          foliage.setColorAt(i, new T.Color(c.c))
        })
        lod.addLevel(foliage, resolution ? 0 : 25, 0.08)
      }
      root.add(lod)
    }
    tree(-9.4, -6.84, 13.65, 1.06)
    tree(12.81, -13.23, 12.51, 0.92)
    for (let i = 0; i < 16; i++) {
      const a = -0.42 * pi + i * 0.058 * pi
      tree(Math.sin(a) * 30, -Math.cos(a) * 32, 12 + rand() * 12, 1.67)
    }
    if (kit) {
      const g = new T.BufferGeometry()
      const points: number[] = []
      for (let i = 0; i < 4; i++) {
        const a = pi * 0.49 * i,
          x = Math.cos(a),
          z = Math.sin(a)
        const h = rand() * 0.36 + 0.64
        points.push(-0.1 * z, 0, 0.1 * x, 0.1 * z, 0, -0.1 * x, 0.42 * x, h, 0.42 * z)
      }
      g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      g.computeVertexNormals()
      const m = new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.96 })
      wind(m)
      const blades = new T.InstancedMesh(g, m, 6200)
      blades.receiveShadow = true
      for (let i = 0; i < blades.count; i++) {
        const x = rand() * 30 - 15,
          z = rand() * 28.8 - 19
        const h = (0.06 + rand() * 0.23) * (Math.abs(x) > 6 || z < -15 ? 1.8 : 0.52)
        q.setFromAxisAngle(v.set(0, 1, 0), i * 0.83)
        blades.setMatrixAt(i, matrix.compose(v.set(x, 0, z), q, size.set(0.28, h, 0.28)))
        blades.setColorAt(i, new T.Color().setHSL(0.192 + 0.084 * rand(), 0.56, 0.109 + 0.18 * rand()))
      }
      root.add(blades)
    }
    // Wildflowers outside the rescue circle.
    for (let i = 0; i < 46; i++) {
      const x = i < 28 ? rand() * 28 - 14 : (i % 2 ? 1 : -1) * (10 + rand() * 4)
      const z = i < 28 ? -16.5 - rand() * 1.79 : rand() * 7 - 13
      const y = 0.5 + rand() * 0.95
      rod([x, 0, z], [x, y, z], 0.045, 0x648a35)
      for (let k = 0; k < 5; k++) {
        const a = k * pi * 0.4
        bulb(
          x + Math.cos(a) * 0.134,
          y + Math.sin(a) * 0.134,
          z,
          0.205,
          0.197,
          0.083,
          i % 3 === 0 ? red : i % 3 === 1 ? cream : honey,
        )
      }
      bulb(x, y, z + 0.04, 0.195, 0.195, 0.114, honey)
      bulb(x + 0.09, y * 0.45, z, 0.26, 0.49, 0.12, teal, flat, [0, 0.25, -0.63])
    }
  }
  for (const [mat, geos] of batches) {
    const geometry = mergeGeometries(geos)
    const mesh = new T.Mesh(geometry, mat)
    mesh.receiveShadow = mat !== shade && mat !== glass && mat !== shine
    mesh.castShadow = mat === flat
    root.add(mesh)
    for (const g of geos) g.dispose()
  }
  for (const g of templates.values()) g.dispose()
  const dispose = () => {
    const materials = new Set<T.Material>(),
      geometries = new Set<T.BufferGeometry>()
    root.traverse((m) => {
      if (m instanceof T.Mesh) {
        if (m instanceof T.InstancedMesh) m.dispose()
        geometries.add(m.geometry)
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) materials.add(mat)
      }
    })
    for (const m of materials) m.dispose()
    for (const g of geometries) g.dispose()
    for (const tex of [wood, normal, shade.map]) tex?.dispose()
    root.clear()
  }
  return {
    stage,
    root,
    update: (t: number) => {
      for (const update of updates) update(t)
    },
    dispose,
  }
}
