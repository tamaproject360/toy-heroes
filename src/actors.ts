import {
  AnimationMixer,
  DoubleSide,
  Group,
  LoopOnce,
  Mesh,
  MeshStandardMaterial,
  type AnimationAction,
} from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

export type ActorKind = 'alino' | 'antie' | 'boss' | 'buddy' | 'enemy'
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const models = new Map<ActorKind, Promise<GLTF>>()
const oneShot = new Set(['hit', 'attack', 'defeat', 'landing', 'jump', 'double', 'dodge'])

// Keep the face legible from any angle. The visor catches two softbox
// reflections in view space, plus a stronger cyan reflection at its edge.
function finishVisor(mat: MeshStandardMaterial) {
  mat.transparent = true
  mat.depthWrite = false
  mat.side = DoubleSide
  mat.forceSinglePass = true
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      [
        'vec3 V = normalize(vViewPosition);',
        'vec3 R = reflect(-V, normalize(normal));',
        'float rim = pow(1.0 - abs(dot(V, normal)), 2.1);',
        'vec2 panel = abs(mat2(0.94,0.34,-0.34,0.94)*(R.xy-vec2(-.52,.60))) - vec2(.125,.152);',
        'float key = (1.0 - smoothstep(-.025,.045,max(panel.x,panel.y))) * smoothstep(0.0,.32,R.z);',
        'float sideLight = smoothstep(.943,.975,R.x) * smoothstep(.01,.17,R.y);',
        'float glint = key*.39 + sideLight*.46;',
        'outgoingLight = mix(vec3(.4,.74,1.0), vec3(2.1,2.2,2.4), clamp(glint*3.0,0.0,1.0)) + outgoingLight*.28;',
        'diffuseColor.a = clamp(.027 + .52*rim + glint,.0,.91);',
        '#include <opaque_fragment>',
      ].join('\n'),
    )
  }
}

async function loadAsset(kind: ActorKind) {
  // Choose geometry once, so rotating a phone never swaps the active skeleton.
  const mobile =
    kind === 'alino' &&
    window.matchMedia('(pointer: coarse)').matches &&
    Math.max(window.innerWidth, window.innerHeight) <= 1200
  const model = mobile ? 'alinoMobile' : kind
  const gltf = await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + model + '.glb')
  gltf.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const mat = object.material as MeshStandardMaterial
    const glass = mat.name === 'Bubble'
    object.castShadow = !glass
    object.receiveShadow = false
    if (glass) {
      object.renderOrder = 2
      finishVisor(mat)
    } else if (mat.name === 'Peach') {
      mat.emissive.setHex(0x4d240c)
    } else if (mat.name === 'Enamel') {
      mat.emissive.setHex(0x131828)
    }
  })
  return gltf
}

/** Clones share geometry and materials but keep their pose and mixer private.
 * Parent transforms own motion. All authored animations run in place. */
export class Actor {
  readonly root = new Group()
  private readonly mixer: AnimationMixer
  private readonly clips = new Map<string, AnimationAction>()
  private active?: AnimationAction

  static async load(kind: ActorKind): Promise<Actor> {
    let asset = models.get(kind)
    if (!asset) {
      asset = loadAsset(kind).catch((error) => {
        models.delete(kind)
        throw error
      })
      models.set(kind, asset)
    }
    return new Actor(await asset, kind)
  }

  private constructor(asset: GLTF, kind: ActorKind) {
    this.root.name = kind
    const figure = clone(asset.scene)
    this.root.add(figure)
    this.mixer = new AnimationMixer(figure)
    for (const clip of asset.animations) {
      const name = clip.name.split('|').pop()!.toLowerCase()
      const action = this.mixer.clipAction(clip)
      if (oneShot.has(name)) {
        action.setLoop(LoopOnce, 1)
        action.clampWhenFinished = true
      }
      this.clips.set(name, action)
    }
    this.update(0, 'idle')
  }

  update(dt: number, state: string) {
    const action = this.clips.get(state) ?? this.clips.get('idle')
    if (action && action !== this.active) {
      const duration = oneShot.has(state) ? 0.055 : 0.125
      const previous = this.active
      const speed =
        state === 'run' ? 1.55 : state === 'walk' ? 1.36 : state === 'landing' || state === 'dodge' ? 1.85 : 1
      action.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).play()
      if (previous) action.crossFadeFrom(previous, duration, false)
      this.active = action
    }
    this.mixer.update(dt)
  }
}
