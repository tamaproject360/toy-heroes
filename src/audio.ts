import type { Fx } from './contracts'

const aliases: Partial<Record<Fx['kind'], string>> = {
  blast: 'hit',
  land: 'hit',
  climb: 'jump',
  grab: 'click',
  enemyHit: 'hit',
  die: 'scan',
  checkpoint: 'switch',
  win: 'pickup',
}

export class Sound {
  private score = new Audio(import.meta.env.BASE_URL + 'audio/orbit.mp3')
  private samples = new Map<string, HTMLAudioElement[]>()
  private ready = false
  private level = 0.55
  private effects = 0.75
  private muted = false
  private hidden = false

  constructor() {
    this.score.preload = 'none'
    this.score.loop = true
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden
      this.sync()
    })
  }
  unlock() {
    if (!this.ready) {
      this.ready = true
      for (const id of ['pulse', 'jump', 'pickup', 'dash', 'scan', 'jet', 'click', 'hit', 'switch']) {
        const clip = new Audio(import.meta.env.BASE_URL + 'audio/' + id + '.mp3')
        clip.preload = 'auto'
        this.samples.set(id, [clip, clip.cloneNode(true) as HTMLAudioElement])
      }
      this.sync()
    }
  }
  set(music: number, effects: number, muted: boolean) {
    this.level = music
    this.effects = effects
    this.muted = muted
    this.sync()
  }
  private sync() {
    this.score.volume = this.level * 0.63
    if (!this.ready || !this.level || this.hidden || this.muted) this.score.pause()
    else if (this.score.paused) void this.score.play().catch(() => {})
    if (this.hidden || this.muted) for (const clips of this.samples.values()) for (const a of clips) a.pause()
  }
  play(id: Fx['kind'] | 'click') {
    if (this.muted || !this.effects || this.hidden) return
    const clips = this.samples.get(id === 'click' ? id : aliases[id] || id)
    if (!clips) return
    const a = clips.find((c) => c.paused) || clips[0]
    a.volume = this.effects * (id === 'land' ? 0.11 : id === 'jet' ? 0.17 : id === 'click' ? 0.38 : 0.56)
    a.playbackRate =
      id === 'die' ? 0.62 : id === 'land' ? 0.82 : id === 'win' ? 1.3 : 0.96 + Math.random() * 0.08
    a.preservesPitch = false
    a.currentTime = 0
    void a.play().catch(() => {})
  }
}
