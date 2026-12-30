import type { SavePoint } from './contracts'

export type Quality = 'auto' | 'low' | 'medium' | 'high'
export interface Profile {
  unlocked: number
  complete: number[]
  active: number
  saves: Record<number, SavePoint>
  quality: Quality
  volume: number
  effects: number
  mute: boolean
}
export const key = 'toyheroes.alino.v1'
export function load(): Profile {
  const defaults: Profile = {
    unlocked: 1,
    complete: [],
    active: 0,
    saves: {},
    quality: 'auto',
    volume: 0.56,
    effects: 0.63,
    mute: false,
  }
  try {
    const data = JSON.parse(localStorage.getItem(key) || 'null')
    if (data && data.unlocked >= 1 && data.unlocked <= 5 && Array.isArray(data.complete) && data.saves)
      return { ...defaults, ...data }
  } catch {}
  return defaults
}

export function store(profile: Profile) {
  try {
    localStorage.setItem(key, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}

export const chapters = [
  {
    name: 'Kamar Antie',
    story: 'Antie berteriak dari bawah. Sebuah bulu logam tertinggal di antara mainan.',
    line: '“Alino! Ravel membawa Antie. Cepat, ikuti jejak cahayanya!”',
    by: 'Piko',
    reward: 'Pemindai menangkap sinyal di balik sofa.',
  },
  {
    name: 'Ruang Keluarga',
    story: 'Suara roda berderak di balik sofa. Pasukan kecil milik Ravel sedang berjaga.',
    line: '“Aku kenal kain itu. Antie menjahitnya untuk sayap Ravel yang patah.”',
    by: 'Alino',
    reward: 'Magnet aktif. Sekarang Alino bisa memindahkan kubus.',
  },
  {
    name: 'Ruang Makan',
    story: 'Pintu dapur terkunci. Di ujung meja, Piko menemukan pelat magnet.',
    line: '“Dulu kita selalu makan bersama. Apa Ravel takut kita melupakannya?”',
    by: 'Alino',
    reward: 'Sirkuit tersambung. Cadangan jetpack bertambah.',
  },
  {
    name: 'Dapur',
    story: 'Dua sakelar menahan kunci pintu taman. Penjaga terakhir Ravel menunggu.',
    line: '“Aku bisa dengar Antie! Hati-hati, air tumpah di lantai.”',
    by: 'Piko',
    reward: 'Pintu taman terbuka. Antie menunggu di rumah pohon.',
  },
  {
    name: 'Halaman Belakang',
    story: 'Di bawah rumah pohon, Ravel menyalakan sangkar energi. Antie terjebak.',
    line: '“Kalau Antie pergi, aku akan sendirian lagi. Kalian tak boleh membawanya!”',
    by: 'Ravel',
    reward: 'Antie bebas.',
  },
]
export const epilogue = [
  ['Antie', '“Alino! Aku tahu kamu pasti datang.”'],
  ['Alino', '“Ravel, kau tidak perlu mengurung Antie supaya dia ingat padamu.”'],
  ['Antie', '“Kemarilah, Ravel. Sayapmu perlu dijahit lagi. Lalu kita main bersama.”'],
]
