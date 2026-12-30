import {
  Play,
  Map,
  Settings,
  X,
  Volume2,
  VolumeX,
  Maximize,
  Gamepad2,
  RotateCcw,
  LockKeyhole,
  ArrowRight,
  Check,
  ChevronRight,
  Heart,
  Zap,
  Pause,
  House,
  MoveUp,
  FastForward,
  Orbit,
  Magnet,
  ScanLine,
  Rocket,
  Wind,
  Star,
  LocateFixed,
  Bed,
  Sofa,
  Utensils,
  CookingPot,
  TreePine,
  Sparkles,
  type IconNode,
} from 'lucide'
import { chapters, epilogue, type Profile } from './profile'
import type { Simulation } from './contracts'
import { touchCapable } from './input'
import './game.css'

export type Screen =
  | 'menu'
  | 'stages'
  | 'settings'
  | 'help'
  | 'loading'
  | 'playing'
  | 'intro'
  | 'paused'
  | 'victory'
  | 'lost'
  | 'finale'
  | 'ending'
  | 'error'
const icon = (data: IconNode, filled = false) =>
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="' +
  (filled ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  data
    .map(
      ([tag, props]) =>
        '<' +
        tag +
        ' ' +
        Object.entries(props)
          .map(([key, value]) => key + '="' + value + '"')
          .join(' ') +
        '/>',
    )
    .join('') +
  '</svg>'
const button = (id: string, title: string, i: IconNode, cls = '') =>
  '<button type="button" class="' +
  cls +
  '" data-do="' +
  id +
  '" aria-label="' +
  title +
  '">' +
  icon(i, i === Play || i === Pause) +
  (cls.includes('circle') ? '' : '<span>' + title + '</span>') +
  '</button>'
const circle = (id: string, title: string, i: IconNode) => button(id, title, i, 'circle')
const image = (name: string) => import.meta.env.BASE_URL + name + '.webp'
const logo = '<img src="' + image('logo') + '" class="logo" alt="Toy Heroes"/>'
const touch = (key: string, label: string, i: IconNode) =>
  '<button data-key="' +
  key +
  '" aria-label="' +
  label +
  '">' +
  icon(i) +
  '<small>' +
  label +
  '</small></button>'
const touchKeys: Record<string, string> = {
  WASD: 'Stik',
  Space: 'Lompat',
  F: 'Jet',
  J: 'Pulsa',
  E: 'Magnet',
  Q: 'Pindai',
  Shift: 'Elak',
  Ctrl: 'Stik pelan',
}
const gpKeys: Record<string, string> = {
  WASD: 'Stik kiri',
  Space: 'A',
  F: 'RB',
  J: 'X',
  E: 'LB',
  Q: 'Y',
  Shift: 'B',
  Ctrl: 'L3',
}
const bindings = [
  ['W A S D', 'Stik kiri', 'Bergerak'],
  ['Spasi ×2', 'A ×2', 'Lompat ganda'],
  ['Tahan F', 'RB', 'Jetpack'],
  ['Shift', 'B', 'Menghindar'],
  ['Klik / J', 'X', 'Pulsa energi'],
  ['Q', 'Y', 'Pindai tujuan'],
  ['Tahan E', 'LB', 'Magnet'],
  ['Seret', 'Stik kanan', 'Putar kamera'],
  ['Esc', 'Start', 'Jeda'],
]
const one = (id: string) => document.getElementById(id)!
function set(id: string, html: string) {
  const el = one(id)
  if (el.dataset.last !== html) {
    el.innerHTML = html
    el.dataset.last = html
  }
}
export class Interface {
  private el = one('ui')
  private timer = 0
  private menuIndex = -1
  screen: Screen = 'menu'
  constructor(
    private prefs: Profile,
    private handle: (id: string, val?: number) => void,
  ) {
    this.el.addEventListener('click', (e) => {
      const item = (e.target as Element).closest<HTMLButtonElement>('[data-do]')
      if (item && !item.disabled) this.handle(item.dataset.do!)
    })
    this.el.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement
      if (input.type === 'range') {
        input.nextElementSibling!.textContent = input.value + '%'
        this.handle(input.id, Number(input.value) / 100)
      }
    })
  }
  navigate(direction: number) {
    const actions = [...this.el.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    if (!actions.length) return
    const current = actions.findIndex((b) => b === document.activeElement)
    this.menuIndex = current < 0 ? 0 : (current + direction + actions.length) % actions.length
    actions[this.menuIndex]?.focus()
  }
  confirm() {
    const btn = document.activeElement
    if (btn instanceof HTMLButtonElement && this.el.contains(btn)) btn.click()
    else
      (
        this.el.querySelector<HTMLButtonElement>('button.primary,button.stage:not(:disabled),button.skip') ??
        this.el.querySelector('button')
      )?.click()
  }
  toast(text: string) {
    const el = one('toast')
    clearTimeout(this.timer)
    el.innerText = text
    el.className = 'on'
    this.timer = window.setTimeout(() => (el.className = ''), 2200)
  }
  show(screen: Screen, id = 1, storyIndex = 0, background = true) {
    this.screen = screen
    const p = this.prefs,
      ch = chapters[id - 1]
    const title = (text: string) =>
      '<div class="panelTitle"><h2>' + text + '</h2>' + circle('back', 'Tutup', X) + '</div>'
    this.el.className = screen
    this.menuIndex = -1
    one('toast').className = ''
    const art = background ? '<div class="art"></div>' : ''
    let html = ''
    switch (screen) {
      case 'menu':
        html =
          art +
          '<div class="motes">' +
          Array.from(
            { length: 30 },
            (_, i) =>
              '<i style="left:' +
              i * 3.33 +
              '%;animation-delay:-' +
              i * 0.73 +
              's;animation-duration:' +
              (6 + (i % 7)) +
              's"></i>',
          ).join('') +
          '</div>' +
          '<section class="home">' +
          logo +
          '<nav>' +
          button('start', p.active ? 'Lanjutkan' : 'Mulai Main', Play, 'primary') +
          button('stages', 'Pilih Misi', Map, 'secondary') +
          button('settings', 'Pengaturan', Settings, 'secondary') +
          '</nav></section>' +
          '<div class="corner">' +
          circle('audio', p.mute ? 'Nyalakan suara' : 'Bisukan suara', p.mute ? VolumeX : Volume2) +
          circle('fullscreen', 'Layar penuh', Maximize) +
          '</div>' +
          '<div class="bottom">' +
          button('help', 'Panduan Kontrol', Gamepad2, 'link') +
          '</div>'
        break
      case 'stages':
        html =
          '<section class="panel wide">' +
          title('Pilih Misi') +
          '<div class="stageList">' +
          chapters
            .map((c, i) => {
              const lock = i >= p.unlocked,
                done = p.complete.includes(i + 1)
              return (
                '<button data-do="stage-' +
                (i + 1) +
                '" class="stage" ' +
                (lock ? 'disabled' : '') +
                '>' +
                '<b>' +
                icon([Bed, Sofa, Utensils, CookingPot, TreePine][i]) +
                '</b><span><small>MISI 0' +
                (i + 1) +
                '</small>' +
                c.name +
                '</span>' +
                icon(lock ? LockKeyhole : done ? Check : ChevronRight) +
                '</button>'
              )
            })
            .join('') +
          '</div></section>'
        break
      case 'settings':
        html =
          '<section class="panel wide">' +
          title('Pengaturan') +
          '<h3>Kualitas grafis</h3><div class="options">' +
          ['auto', 'low', 'medium', 'high']
            .map(
              (q, i) =>
                '<button data-do="quality-' +
                q +
                '" aria-pressed="' +
                (p.quality === q) +
                '">' +
                ['Otomatis', 'Rendah', 'Sedang', 'Tinggi'][i] +
                '</button>',
            )
            .join('') +
          '</div>' +
          (['volume', 'effects'] as const)
            .map(
              (k, i) =>
                '<label for="' +
                k +
                '">' +
                (i ? 'Efek suara' : 'Musik') +
                '<input type="range" id="' +
                k +
                '" value="' +
                Math.round(p[k] * 100) +
                '"/><span>' +
                Math.round(p[k] * 100) +
                '%</span></label>',
            )
            .join('') +
          button('audio', p.mute ? 'Nyalakan suara' : 'Bisukan suara', p.mute ? VolumeX : Volume2, 'link') +
          '</section>'
        break
      case 'help':
        html =
          '<section class="panel wide">' +
          title('Panduan Kontrol') +
          '<div class="bind">' +
          bindings
            .map(
              ([key, pad, fn]) => '<span>' + fn + '</span><kbd>' + key + '</kbd><small>' + pad + '</small>',
            )
            .join('') +
          '</div><p>Terus maju saat bergantung untuk memanjat. Di layar sentuh, geser sisi kanan untuk memutar kamera.</p></section>'
        break
      case 'loading':
        html =
          art +
          '<section class="load">' +
          icon(Orbit) +
          '<h2>' +
          ch.name +
          '</h2><div class="track"><b id="progress"></b></div><p>Menyiapkan misi 0' +
          id +
          '</p></section>'
        break
      case 'intro':
      case 'finale': {
        const [name, line] =
          screen === 'intro'
            ? storyIndex
              ? [ch.by, ch.line]
              : ['Misi 0' + id + '   /   ' + ch.name, ch.story]
            : epilogue[storyIndex]
        html =
          '<section class="dialog"><b>' +
          name +
          '</b><p>' +
          line +
          '</p></section>' +
          button('skip', 'Lewati', FastForward, 'skip link')
        break
      }
      case 'playing':
        html =
          '<div class="meters"><div id="hp"></div><div class="power">' +
          icon(Rocket) +
          '<div><i id="fuel"></i></div></div></div>' +
          '<div class="mission"><div><small>0' +
          id +
          ' &nbsp; ' +
          ch.name +
          '</small><strong id="objective"></strong></div>' +
          '<b>' +
          icon(Zap, true) +
          '<span id="cells"></span></b></div>' +
          circle('pause', 'Jeda', Pause) +
          '<div id="foe"></div><div id="waypoint">' +
          icon(LocateFixed) +
          '<b></b></div>' +
          '<div id="hint"></div><div id="hurt"></div>' +
          (touchCapable
            ? '<button data-key="stick" aria-label="Bergerak" id="stick"><i id="knob"></i></button><div id="touch">' +
              touch('KeyQ', 'Pindai', ScanLine) +
              touch('ShiftLeft', 'Elak', Wind) +
              (id === 3 ? touch('KeyE', 'Magnet', Magnet) : '') +
              touch('KeyF', 'Jet', Rocket) +
              touch('KeyJ', 'Pulsa', Zap) +
              touch('Space', 'Lompat', MoveUp) +
              '</div>'
            : '')
        break
      case 'paused':
        html =
          '<section class="panel">' +
          title('Jeda') +
          '<nav>' +
          button('resume', 'Lanjutkan', Play, 'primary') +
          button('retry', 'Dari Checkpoint', RotateCcw) +
          button('help', 'Panduan Kontrol', Gamepad2) +
          button('settings', 'Pengaturan', Settings) +
          button('menu', 'Menu Utama', House) +
          '</nav></section>'
        break
      case 'lost':
        html =
          '<section class="panel centered">' +
          icon(Rocket) +
          '<h2>Energi habis</h2><p>Piko akan membawamu kembali ke checkpoint terakhir.</p><nav>' +
          button('retry', 'Coba Lagi', RotateCcw, 'primary') +
          button('menu', 'Menu Utama', House) +
          '</nav></section>'
        break
      case 'victory':
        html =
          '<section class="panel centered"><div class="stars">' +
          icon(Star, true).repeat(3) +
          '</div><small>MISI 0' +
          id +
          ' SELESAI</small>' +
          '<h2>' +
          ch.name +
          '</h2><p>' +
          ch.reward +
          '</p><nav>' +
          button('next', 'Misi Berikutnya', ArrowRight, 'primary') +
          button('menu', 'Menu Utama', House) +
          '</nav></section>'
        break
      case 'ending':
        html =
          '<section class="panel centered">' +
          icon(Sparkles) +
          '<small>AKHIR PETUALANGAN</small><h2>Antie selamat!</h2><p>Di rumah pohon itu, Antie punya tempat untuk semua pahlawannya. Termasuk Ravel.</p><nav>' +
          button('menu', 'Menu Utama', House, 'primary') +
          button('stages', 'Main Lagi', RotateCcw) +
          '</nav></section>'
        break
      case 'error':
        html =
          '<section class="panel centered"><h2>Misi belum termuat</h2><p id="reason"></p>' +
          button('menu', 'Menu Utama', House, 'primary') +
          '</section>'
    }
    this.el.innerHTML = html.includes('class="panel') ? art + '<div class="dim">' + html + '</div>' : html
  }
  hud(sim: Simulation, pad: boolean, waypoint: { x: number; y: number; off: boolean; angle: number }) {
    set(
      'hp',
      Array.from(
        { length: sim.maxHp },
        (_, i) => '<i class="' + (i < sim.hp ? 'full' : 'empty') + '">' + icon(Heart, true) + '</i>',
      ).join(''),
    )
    one('fuel').style.transform = 'scaleX(' + sim.fuel + ')'
    set('objective', sim.objective)
    set('cells', sim.collected.filter(Boolean).length + ' / ' + sim.collected.length)
    const foe = sim.foes.find((f) => f.hp && Math.hypot(sim.p[0] - f.p[0], sim.p[2] - f.p[2]) < 5.6)
    set(
      'foe',
      foe
        ? '<b>' +
            (foe.kind === 'boss' ? 'Ravel' : foe.kind === 'mini' ? 'Penjaga dapur' : 'Kumbang penjaga') +
            '</b><div><i style="width:' +
            (foe.hp / foe.maxHp) * 100 +
            '%"></i></div>'
        : '',
    )
    const message =
      touchCapable && !pad
        ? sim.hint
            .replace('[WASD] Bergerak  ·  [Space] Lompat', 'Geser [WASD]  ·  Ketuk [Space]')
            .replace('Tahan [Ctrl] untuk memperlambat', 'Geser stik sedikit untuk berjalan')
            .replace('Tekan [Space]', 'Ketuk [Space]')
        : sim.hint
    set(
      'hint',
      message.replace(
        /\[(\w+)\]/g,
        (_, k) =>
          '<kbd>' + (pad ? gpKeys[k] : touchCapable ? touchKeys[k] : k === 'Space' ? 'Spasi' : k) + '</kbd>',
      ),
    )
    const marker = one('waypoint')
    marker.style.left = waypoint.x + 'px'
    marker.style.top = waypoint.y + 'px'
    marker.style.setProperty('--angle', waypoint.angle + 'rad')
    marker.className = (waypoint.off ? 'off ' : '') + (sim.scanTime > 0 ? 'scanning' : '')
    const dist = Math.hypot(...sim.target.map((v, i) => v - sim.p[i]))
    const label = marker.lastElementChild!
    const distance = sim.scanTime > 0 ? Math.round(dist * 22) + ' cm' : ''
    if (label.textContent !== distance) label.textContent = distance
    marker.style.opacity = !sim.scanTime && (dist < 1.3 || (!!foe && !waypoint.off)) ? '0' : '1'
  }
}
