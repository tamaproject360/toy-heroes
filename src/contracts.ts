export type V = [number, number, number]
export interface Solid {
  p: V // CENTER
  size: V // full xyz
  ice?: boolean
  moving?: V // max offset times sin(t * 1.35), visual supplied by root
}
export interface Stage {
  id: number // 1 through 5
  spawn: V
  solids: Solid[] // incl floor, boundaries and all camera blockers
  cells: V[] // feet height (surface)
  exit: V // surface
  enemies: { p: V; kind: 'enemy' | 'mini' | 'boss'; patrol: number }[] // p at feet, patrol radius x
  hazards: { p: V; offset: V }[] // feet at center of 0.8 wide moving toy mine, offset*sin(t*1.8)
  cube?: V // feet (0.75 unit cube)
  plate?: V // feet
  switches: V[] // feet
}
export interface Controls {
  x: number
  z: number // world movement -1..1
  jump: boolean
  pulse: boolean
  scan: boolean
  dash: boolean // pressed (one frame)
  jet: boolean
  grab: boolean
  slow: boolean // held
}
export interface Foe {
  p: V
  yaw: number
  kind: 'enemy' | 'mini' | 'boss'
  hp: number
  maxHp: number
  state: string
}
export interface Fx {
  kind:
    | 'jump'
    | 'land'
    | 'jet'
    | 'grab'
    | 'climb'
    | 'hit'
    | 'pulse'
    | 'scan'
    | 'pickup'
    | 'switch'
    | 'checkpoint'
    | 'enemyHit'
    | 'blast'
    | 'win'
    | 'die'
    | 'dash'
  p: V
  value?: number
}
export interface Simulation {
  p: V // hero feet
  yaw: number // 0 faces +Z
  state: string // idle walk run jump double landing climbing grabbing pushing pulling jetpack attack dodge hit defeat victory
  hp: number
  maxHp: number
  fuel: number // 0-1
  collected: boolean[]
  activated: boolean[]
  solved: boolean
  unlocked: boolean
  foes: Foe[]
  cube?: V
  hazards: V[]
  moving: V[] // all feet, except moving = centers (in solid order)
  time: number
  status: 'playing' | 'dead' | 'won'
  objective: string
  hint: string
  target: V
  scanTime: number
  step(dt: number, input: Controls): Fx[] // 1/60 fixed
  save(): SavePoint
  respawn(): void
  dispose(): void
}
export interface SavePoint {
  p: V
  collected: boolean[]
  activated: boolean[]
  solved: boolean
  defeated: boolean[]
}
