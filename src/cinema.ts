import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Stage, V } from './contracts'
import type { Quality } from './profile'

const { clamp, damp } = T.MathUtils
const near = 0.045,
  far = 100
const screenVertex = `
varying vec2 coord;
void main(){
  coord=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`

// Run opposing pairs of depth probes at half resolution. A plane has equal
// and opposite gradients. Only concave features should darken in the result.
const lightsFragment = `
varying vec2 coord;
uniform sampler2D image,depth;
uniform vec2 texel;
uniform float screenScale;
float linearDepth(vec2 p) {
  return ${near * far}/(${far.toFixed(1)}-texture2D(depth,p).x*${far - near});
}
float neighbour(float z,vec2 offset){
  float delta=z-linearDepth(coord+offset);
  return clamp((delta-.009)*6.,-1.,1.)*(1.-smoothstep(.18,.44,abs(delta)));
}
float valley(float z,vec2 v){
  return max(0.,neighbour(z,v)+neighbour(z,-v));
}
void main(){
  float z=linearDepth(coord);
  float r=clamp(screenScale/z,3.,20.);
  float ao=valley(z,texel*vec2(r,0.))+valley(z,texel*vec2(0.,r))+
           valley(z,texel*vec2(.36,.36)*r)+valley(z,texel*vec2(.36,-.36)*r);
  vec3 c=texture2D(image,coord).rgb;
  float b=max(c.r,max(c.g,c.b));
  gl_FragColor=vec4(min(c,vec3(5.))*smoothstep(1.05,2.7,b),1.-min(.39,ao*.128));
}`

const blurFragment = `
varying vec2 coord;
uniform sampler2D image;
uniform vec2 delta;
void main(){
  gl_FragColor = .20 * texture2D(image,coord);
  for(int i=1;i<=3;i++){
    vec2 d=delta*float(i);
    gl_FragColor+=(.2333333-.05*float(i))*(texture2D(image,coord+d)+texture2D(image,coord-d));
  }
}`

const finishFragment = `
varying vec2 coord;
uniform sampler2D image,depth,ambient,lights;
uniform float focus;
uniform vec2 texel;
uniform float indoors;
uniform mat4 cameraToWorld,clipToCamera;
void main(){
  vec3 rgb=texture2D(image,coord).rgb;
  float fragmentZ=texture2D(depth,coord).x;
  vec4 pos=clipToCamera*vec4(coord*2.-1.,fragmentZ*2.-1.,1.);
  vec3 world=(cameraToWorld*(pos/pos.w)).xyz;
  if(focus>0.){
    float z=-pos.z/pos.w;
    float coc=smoothstep(.13,.89,1.-focus/z);
    vec2 span=texel*coc*3.5;
    if(coc>.04){
      vec3 blurred=rgb;
      for(int i=0;i<8;i++){
        float angle=float(i)*.785398;
        blurred+=texture2D(image,coord+span*vec2(cos(angle),sin(angle))).rgb;
      }
      rgb=mix(rgb,blurred/9.,coc);
    }
  }
  vec4 detail=texture2D(ambient,coord);
  vec3 halo=texture2D(lights,coord).rgb;
  // Project the western sash windows onto all lit surfaces. Furniture and
  // characters retain their dynamic shadow maps within the warm patch.
  if(indoors>.5) {
    float reach=world.x+10.5;
    vec2 pane=world.yz+reach*vec2(.68,.22);
    float penumbra=.09+max(0.,reach)*.025;
    vec2 distanceToBorder=abs(pane-vec2(6.7,0.))-vec2(4.,7.);
    float sunshine=1.-smoothstep(-penumbra,penumbra,max(distanceToBorder.x,distanceToBorder.y));
    float distanceToSash=min(abs(pane.x-6.7),abs(mod(pane.y+1.75,3.5)-1.75));
    sunshine*=.23+.77*smoothstep(.03,.14+penumbra,distanceToSash);
    rgb*=mix(vec3(.52,.61,.8),vec3(1.4,1.17,.86),sunshine);
    rgb+=vec3(.11,.061,.022)*sunshine*smoothstep(1.,11.,-pos.z/pos.w);
  }
  if(focus>0.){
    // Broad, soft portrait bounce with falloff behind the subject.
    float reflector=(1.-smoothstep(focus,focus+1.5,-pos.z/pos.w))
      *(1.-smoothstep(2.5,7.,focus));
    rgb*=1.+vec3(.48,.31,.16)*reflector;
  }
  rgb=rgb*detail.a*mix(1.,detail.a,.7)+halo*.23+detail.rgb*.015;
  vec2 screen=coord*2.-1.;
  float strength=dot(screen,screen);
  rgb*=1.-.217*strength;
  float luma=dot(rgb,vec3(.2126,.7152,.0722));
  rgb=mix(vec3(luma),rgb,1.14);
  rgb+=vec3(.003,.006,.015)*exp(-3.*luma);
  gl_FragColor=vec4(max(rgb,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

/** A single world render, a shared AO / highlight pass, then two small
 * separable blur buffers and the final ACES conversion. No second scene draw. */
class Lens {
  private frame = new T.WebGLRenderTarget(2, 2, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(2, 2),
  })
  private glow = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: T.HalfFloatType })
  private blurX = this.glow.clone()
  private blurY = this.glow.clone()
  private screen = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial())
  private lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private texel = new T.Vector2()
  private passes = [lightsFragment, blurFragment, blurFragment, finishFragment].map(
    (fragmentShader, i) =>
      new T.ShaderMaterial({
        vertexShader: screenVertex,
        fragmentShader,
        depthTest: false,
        depthWrite: false,
        toneMapped: i === 3,
        uniforms: {
          image: { value: [this.frame, this.glow, this.blurX, this.frame][i].texture },
          depth: { value: this.frame.depthTexture },
          ambient: { value: this.glow.texture },
          lights: { value: this.blurY.texture },
          texel: { value: this.texel },
          delta: { value: new T.Vector2() },
          focus: { value: 0 },
          screenScale: { value: 1 },
          indoors: { value: 1 },
          cameraToWorld: { value: new T.Matrix4() },
          clipToCamera: { value: new T.Matrix4() },
        },
      }),
  )
  resize(w: number, h: number, msaa: boolean) {
    const samples = msaa ? 2 : 0
    if (this.frame.samples !== samples) this.frame.dispose()
    this.frame.samples = samples
    this.frame.setSize(w, h)
    this.glow.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    const x = Math.ceil(w / 6),
      y = Math.ceil(h / 6)
    this.blurX.setSize(x, y)
    this.blurY.setSize(x, y)
    this.texel.set(1 / w, 1 / h)
    this.passes[1].uniforms.delta.value.set(1 / x, 0)
    this.passes[2].uniforms.delta.value.set(0, 1 / y)
  }
  draw(r: T.WebGLRenderer, s: T.Scene, c: T.PerspectiveCamera, focus: number, inside: boolean) {
    r.setRenderTarget(this.frame)
    r.render(s, c)
    this.passes[0].uniforms.screenScale.value = (0.13 * this.frame.height) / Math.tan((c.fov * Math.PI) / 360)
    this.passes[3].uniforms.focus.value = focus
    this.passes[3].uniforms.indoors.value = +inside
    this.passes[3].uniforms.cameraToWorld.value = c.matrixWorld
    this.passes[3].uniforms.clipToCamera.value = c.projectionMatrixInverse
    const targets = [this.glow, this.blurX, this.blurY, null]
    for (let i = 0; i < 4; i++) {
      this.screen.material = this.passes[i]
      r.setRenderTarget(targets[i])
      r.render(this.screen, this.lens)
    }
  }
  release() {
    for (const t of [this.frame, this.glow, this.blurX, this.blurY]) t.dispose()
  }
}

function makeDust() {
  const pos = new Float32Array(3 * 860)
  for (let i = 0; i < pos.length; i++) pos[i] = Math.random()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(pos, 3))
  const m = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, pixels: { value: 1 } },
    vertexShader: `
      uniform float time,pixels;
      varying float alpha;
      void main(){
        float phase=time*(.18+position.x*.24)+position.z*160.;
        vec3 p=position*vec3(21.,9.,28.)-vec3(10.5,0.,14.);
        p+=vec3(cos(phase)*.64,sin(phase*.7)*.46,sin(phase)*.65);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(pixels*(.005+.022*position.y)/max(.1,-mv.z),1.4,7.);
        alpha=(.23+.18*cos(phase*2.))*smoothstep(.45,2.,-mv.z);
      }`,
    fragmentShader: `
      varying float alpha;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(2.,1.55,.74,alpha*(1.-smoothstep(.05,1.,dot(uv,uv))));
      }`,
  })
  const points = new T.Points(geometry, m)
  points.frustumCulled = false
  return points
}

function makeBeams() {
  const beams = new T.Group()
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 v;
      varying float fade;
      void main(){
        v=uv;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        fade=smoothstep(.25,2.,-mv.z)*abs(dot(normalMatrix*normal,normalize(mv.xyz)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 v;
      varying float fade;
      void main(){
        float power=smoothstep(0.,.33,v.y)*(1.-smoothstep(.66,1.,v.y));
        power*=.75+.15*cos(30.*v.y)+.1*sin(13.*v.y);
        power*=1.-smoothstep(.04,.95,v.x);
        gl_FragColor=vec4(1.,.68,.28,power*fade*.115);
      }`,
  })
  for (let i = 0; i < 4; i++) {
    const plane = new T.Mesh(new T.PlaneGeometry(17, 3.1 + i * 0.52), material)
    plane.position.set(-3.15, 4.78, -5.25 + i * 3.5)
    plane.rotation.set((i - 2) * 0.17, 0, -0.555, 'ZXY')
    beams.add(plane)
  }
  return beams
}

export class Cinema {
  readonly renderer: T.WebGLRenderer
  readonly camera = new T.PerspectiveCamera(53, 1, near, far)
  readonly scene = new T.Scene()
  private sun = new T.DirectionalLight(0xffd39a, 2.9)
  private sky = new T.HemisphereLight(0xc4dcff, 0xe2987f, 0.85)
  private bounce = new T.DirectionalLight(0xcadfff, 0.37)
  private lens = new Lens()
  private dust = makeDust()
  private beams = makeBeams()
  private quality: Exclude<Quality, 'auto'> = 'medium'
  private scale = 1
  private duration = 0
  private frames = 0
  private mobile = matchMedia('(pointer:coarse)').matches
  private stage?: Stage
  private focus = 0
  private pivot = new T.Vector3()
  private ray = new T.Ray()
  private bounds = new T.Box3()
  private hit = new T.Vector3()
  private distance = 4
  private tilt = 0.36

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: false,
      powerPreference: 'high-performance',
    }))
    r.toneMapping = T.ACESFilmicToneMapping
    r.shadowMap.type = T.PCFShadowMap
    const studio = new RoomEnvironment()
    const pmrem = new T.PMREMGenerator(r)
    this.scene.environment = pmrem.fromScene(studio, 0.04, 0.1, 100, { size: 128 }).texture
    studio.dispose()
    pmrem.dispose()
    r.info.autoReset = false
    this.camera.name = 'CAM_Alino'
    this.sun.position.set(-21, 14.28, 4.62)
    this.sun.shadow.bias = -0.00016
    this.sun.shadow.normalBias = 0.023
    this.sun.shadow.radius = 2.1
    this.bounce.position.set(6, 4, -5)
    this.scene.add(this.sun, this.sky, this.bounce, this.beams, this.dust)
    this.resize()
  }

  setup(stage: Stage, quality: Quality) {
    this.stage = stage
    const r = this.renderer
    const weak = navigator.hardwareConcurrency < 6
    this.quality = quality === 'auto' ? (this.mobile || weak ? 'low' : 'high') : quality
    if (!r.extensions.has('EXT_color_buffer_float')) this.quality = 'low'
    const low = this.quality === 'low',
      high = this.quality === 'high',
      outside = stage.id === 5
    this.scale = 1
    this.duration = this.frames = 0
    const side = outside ? 23 : 17
    Object.assign(this.sun.shadow.camera, {
      top: side,
      bottom: -side,
      left: -side,
      right: side,
      near: 0.5,
      far: 64,
    })
    this.sun.shadow.camera.updateProjectionMatrix()
    const shadowSize = high ? 2048 : 1024
    if (this.sun.shadow.map && (low || this.sun.shadow.map.width !== shadowSize)) {
      this.sun.shadow.map.dispose()
      this.sun.shadow.map = null
    }
    this.sun.shadow.mapSize.setScalar(shadowSize)
    this.sun.castShadow = r.shadowMap.enabled = !low
    this.sun.intensity = low ? 2.25 : outside ? 4 : 3.9
    this.sky.intensity = outside ? 1.13 : 0.96
    r.toneMappingExposure = outside ? 0.85 : 0.97
    this.scene.environmentIntensity = low ? 0.24 : 0.19
    this.scene.background = new T.Color(outside ? 0x8fc9ff : 0xffe2b8)
    this.scene.fog = outside ? new T.Fog(0xffdab2, 19, 70) : new T.Fog(0xffdbb9, 11, 54)
    this.beams.visible = !outside && !low
    this.dust.geometry.setDrawRange(0, low ? 170 : high ? 860 : 500)
    if (low) this.lens.release()
    this.resize()
  }

  resize() {
    const w = window.innerWidth,
      h = window.innerHeight
    if (!w || !h) return
    const budget = { high: 2400000, medium: 1500000, low: 920000 }[this.quality]
    const ratio = Math.min(devicePixelRatio, 1.8, Math.sqrt(budget / (w * h))) * this.scale
    const px = Math.max(1, Math.floor(w * ratio)),
      py = Math.max(1, Math.floor(h * ratio))
    this.renderer.setSize(px, py, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.dust.material.uniforms.pixels.value = py
    if (this.quality !== 'low') this.lens.resize(px, py, this.quality === 'high')
  }

  /** Cast the camera arm against the same boxes as the Rapier level.
   * Inflation keeps the four corners of the near plane clear of surfaces. */
  private sweep(yaw: number, pitch: number, zoom: number, moving: V[]) {
    let d = zoom,
      index = 0
    this.ray.origin.copy(this.pivot)
    this.ray.direction.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
    for (const block of this.stage!.solids) {
      const [x, y, z] = block.moving ? moving[index++] || block.p : block.p
      const [w, h, l] = block.size
      this.bounds.min.set(x - w * 0.5 - 0.115, y - h * 0.5 - 0.115, z - l * 0.5 - 0.115)
      this.bounds.max.set(x + w * 0.5 + 0.115, y + h * 0.5 + 0.115, z + l * 0.5 + 0.115)
      if (this.ray.intersectBox(this.bounds, this.hit)) d = Math.min(d, this.hit.distanceTo(this.pivot))
    }
    return d
  }

  follow(p: V, yaw: number, pitch: number, zoom: number, dt: number, moving: V[], snap: boolean) {
    this.focus = 0
    const aim = p[1] + 0.91
    // Yield slightly to vertical acceleration but keep the helmet visible
    // during long descents. Horizontally the character cannot slip behind a
    // corner before the boom reaches it.
    const lift = snap ? aim : clamp(damp(this.pivot.y, aim, 16, dt), aim - 0.22, aim + 0.25)
    this.pivot.set(p[0], lift, p[2])
    // Lift the boom over a chair or shelf before shortening it. With a solid
    // wall directly behind the avatar, approach a bird's eye angle.
    let desired = pitch,
      clearance = this.sweep(yaw, pitch, zoom, moving)
    const minClearance = Math.min(2.15, zoom - 0.08)
    for (let test = pitch + 0.12; clearance < minClearance && test < 1.66; test += 0.12) {
      const angle = Math.min(1.55, test)
      const d = this.sweep(yaw, angle, zoom, moving)
      if (d > clearance) {
        desired = angle
        clearance = d
      }
    }
    // Under the dining table, there may be more room below than above.
    if (clearance < 1.55) {
      for (let test = pitch - 0.12; clearance < minClearance && test > -0.25; test -= 0.12) {
        const d = this.sweep(yaw, test, zoom, moving)
        if (d > clearance) {
          desired = test
          clearance = d
        }
      }
    }
    this.tilt = snap ? desired : damp(this.tilt, desired, desired > this.tilt ? 15 : 6, dt)
    let limit = this.sweep(yaw, this.tilt, zoom, moving)
    if (limit < 1.1 && clearance > limit) {
      this.tilt = desired
      limit = this.sweep(yaw, this.tilt, zoom, moving)
    }
    this.distance = snap ? limit : Math.min(limit, damp(this.distance, limit, 7, dt))
    this.camera.position.copy(this.pivot).addScaledVector(this.ray.direction, Math.max(0.12, this.distance))
    this.camera.lookAt(this.pivot)
    const fov = (this.camera.aspect < 1 ? 64 : 52) + Math.max(0, 3.2 - this.distance) * 5
    this.camera.fov = snap ? fov : damp(this.camera.fov, fov, 7, dt)
    this.camera.updateProjectionMatrix()
  }

  shot(eye: V, look: V, fov: number) {
    this.camera.position.set(...eye)
    this.camera.lookAt(...look)
    this.camera.fov = fov
    this.camera.updateProjectionMatrix()
    this.focus = this.camera.position.distanceTo(this.hit.set(...look))
  }

  render(dt: number) {
    const r = this.renderer
    r.info.reset()
    this.dust.material.uniforms.time.value += dt
    if (this.quality === 'low') r.render(this.scene, this.camera)
    else this.lens.draw(r, this.scene, this.camera, this.focus, this.stage?.id !== 5)
    // Ignore background tabs and shader compilation spikes. A deadband and
    // slow increases prevent a visible oscillation near the frame budget.
    if (dt > 0 && dt < 0.24) {
      this.duration += dt
      this.frames++
      if (this.duration > 2.4) {
        const fps = this.frames / this.duration
        const change = fps < (this.mobile ? 27 : 48) ? -0.11 : fps > (this.mobile ? 37 : 57) ? 0.045 : 0
        const next = clamp(this.scale + change, 0.62, 1)
        this.duration = this.frames = 0
        if (next !== this.scale) {
          this.scale = next
          this.resize()
        }
      }
    }
  }
}
