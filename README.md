<div align="center">

# 🚀 Toy Heroes — Petualangan Alino

**Petualangan 3D WebGL berbahasa Indonesia tentang Alino, robot mainan setinggi 22 cm yang menjelajahi rumah untuk menyelamatkan Antie.**

[![Live Demo](https://img.shields.io/badge/🎮_Mainkan_Sekarang-toyheroes.vercel.app-0ea5e9?style=for-the-badge)](https://toyheroes.vercel.app)
[![Version](https://img.shields.io/badge/Versi-1.0.0-22c55e?style=for-the-badge)](docs/CHANGELOG.md)
[![Three.js](https://img.shields.io/badge/Three.js-0.188-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.1-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Rapier3D](https://img.shields.io/badge/Physics-Rapier3D_WASM-f97316?style=for-the-badge)](https://rapier.rs/)
[![WebGL2](https://img.shields.io/badge/WebGL-2.0-990000?style=for-the-badge&logo=webgl&logoColor=white)](https://get.webgl.org/)

![Toy Heroes — Menu Utama](docs/screenshots/main-menu.jpg)

[🎮 Mainkan Live](https://toyheroes.vercel.app) · [📸 Galeri](#-galeri-screenshot) · [🕹️ Kontrol](#️-kontrol) · [🗺️ Rute Misi](#️-rute-kampanye--simpanan) · [🏗️ Arsitektur](#️-arsitektur) · [📋 Roadmap](docs/task.md) · [📝 Changelog](docs/CHANGELOG.md)

</div>

---

## ✨ Fitur Utama

- 🤖 **Dunia Skala Mainan (1 unit = 22 cm)** — Jelajahi lima ruangan rumah yang terasa raksasa dari sudut pandang Alino, lengkap dengan prolog, cutscene waktu nyata, pertarungan bos, dan epilog.
- ⚡ **Simulasi Fisika 60 Hz Deterministik** — Didukung `@dimforge/rapier3d-compat` (WASM) dengan *coyote time* (120 ms), *jump buffering* (140 ms), panjat tepian (*ledge climb*), jetpack, pulsa energi, magnet kubus, dan lantai licin.
- 🎨 **Pipeline Visual 3D Modern** — Three.js + HDR RGBA16F post-processing (AO, bloom, vignette, proyeksi cahaya jendela), kompresi model **Meshopt GLB**, tekstur **KTX2 Basis Universal** dengan fallback JPEG, serta resolusi adaptif otomatis.
- 🎮 **Multi-Perangkat & Multi-Kontrol** — Mendukung **Keyboard + Mouse**, **Gamepad Standar (Gamepad API)**, dan **Layar Sentuh** (joystick virtual + tombol aksi responsif).
- 💾 **Progres & Checkpoint Otomatis** — Progres kampanye, pembukaan misi, pengaturan grafis/audio, dan checkpoint tersimpan lokal di `localStorage` (`toyheroes.alino.v1`).
- 🧪 **Teruji Otomatis** — Dilengkapi suite pengujian end-to-end Playwright untuk seluruh kampanye, kontrol sentuh/gamepad, dan tolok ukur performa 60 FPS.

---

## 📸 Galeri Screenshot

| 🛏️ Misi 1 — Kamar Antie | 🛋️ Misi 2 — Ruang Keluarga |
| :---: | :---: |
| ![Kamar Antie](docs/screenshots/stage-1-bedroom.jpg) | ![Ruang Keluarga](docs/screenshots/stage-2-livingroom.jpg) |
| *Eksplorasi rak, buku, dan ranjang bersama Piko* | *Pertempuran melawan kumbang penjaga dengan pulsa energi* |

| 🍽️ Misi 3 — Ruang Makan | 🍳 Misi 4 — Dapur |
| :---: | :---: |
| ![Ruang Makan](docs/screenshots/stage-3-diningroom.jpg) | ![Dapur](docs/screenshots/stage-4-kitchen.jpg) |
| *Teka-teki magnet: dorong dan tarik kubus ke pelat* | *Menghindari serangan penjaga dapur di lantai licin* |

| 🌳 Misi 5 — Halaman Belakang (Bos Ravel) | 💛 Epilog — Penyelamatan Antie |
| :---: | :---: |
| ![Halaman Belakang](docs/screenshots/stage-5-backyard-boss.jpg) | ![Penyelamatan Antie](docs/screenshots/ending-rescue.jpg) |
| *Pertarungan akhir melawan Ravel di bawah rumah pohon* | *Cutscene epilog waktu nyata setelah membebaskan Antie* |

---

## 🚀 Mulai Bermain

### 🌐 Main Langsung di Browser

Kunjungi **[https://toyheroes.vercel.app](https://toyheroes.vercel.app)** menggunakan browser modern yang mendukung **WebGL 2** dan **WebAssembly**.

### 💻 Menjalankan Secara Lokal

> Lingkungan teruji: **Node.js 20+** (dikembangkan pada Node 26.12 / npm 11.20).

```bash
# 1. Clone repositori
git clone https://github.com/tamaproject360/toy-heroes.git
cd toy-heroes

# 2. Pasang dependensi
npm ci

# 3. Jalankan server pengembangan (http://127.0.0.1:4273/)
npm run dev -- --host 127.0.0.1
```

Untuk build produksi dan pratinjau lokal (`http://127.0.0.1:4274/`):

```bash
npm run build
npm run preview -- --host 127.0.0.1
```

> [!NOTE]
> - Gim harus dijalankan melalui **HTTP atau HTTPS** (bukan `file://`) karena memuat modul ES, WebAssembly, dan aset GLB/KTX2.
> - Musik latar mulai diputar setelah interaksi pertama pemain.
> - Mode **lanskap** disarankan untuk perangkat layar sentuh.

---

## 🕹️ Kontrol

| Aksi | ⌨️ Keyboard & Mouse | 🎮 Gamepad Standar | 📱 Layar Sentuh |
| --- | --- | --- | --- |
| **Gerak** | `WASD` atau Tombol Panah | Stik Kiri | Stik virtual kiri |
| **Berjalan pelan** | `Ctrl` + arah | Gerakkan sedikit atau `L3` | Geser stik sedikit |
| **Kamera** | Seret mouse, gulir untuk zoom | Stik Kanan | Geser sisi kanan |
| **Lompat / Lompat ganda** | `Spasi` (tekan lagi di udara) | `A` | Tombol **Lompat** |
| **Naik tepian** | Dorong ke tepi, maju / `Spasi` | `A` atau arah maju | Maju atau **Lompat** |
| **Jetpack** | Tahan `F` atau `Spasi` | `RB` | Tahan **Jet** |
| **Pulsa energi** | `J` atau Klik Kiri | `X` atau `RT` | Tombol **Pulsa** |
| **Pindai tujuan** | `Q` | `Y` | Tombol **Pindai** |
| **Geser kubus (Magnet)** | Tahan `E` + bergerak | `LB` atau `LT` | Tahan **Magnet** + stik |
| **Menghindar (Dodge)** | `Shift` | `B` | Tombol **Elak** |
| **Jeda** | `Esc` | `Start` | Ikon jeda |
| **Navigasi Menu** | Panah, `Enter`, `Esc` | D-pad, `A`, `B` | Ketuk tombol |

💡 **Tips:** Isi ulang jetpack dengan mendarat dan melepaskan tombol. Pulsa energi memancar 360°. Hindari lingkaran merah sebelum musuh menghentak. Pemindai menunjukkan jarak ke sasaran dalam sentimeter.

---

## 🗺️ Rute Kampanye & Simpanan

1. 🛏️ **Kamar Antie** — Lewati buku, rak, dan ranjang untuk mengambil tiga sel bintang. Turun dan pindai bulu logam di dekat gerbang.
2. 🛋️ **Ruang Keluarga** — Lintasi meja dan sofa. Hindari ranjau bergerak lalu nonaktifkan kedua kumbang penjaga untuk membuka jalur.
3. 🍽️ **Ruang Makan** — Naiki kursi dan meja, lalu turun di sisi seberang. Gunakan magnet untuk mendorong/menarik kubus hingga cincin pelat menyala hijau.
4. 🍳 **Dapur** — Manfaatkan kaleng, pelantar bergerak, dan jetpack. Aktifkan dua sakelar pemanggang dengan pulsa, lewati lantai es licin, dan kalahkan penjaga dapur.
5. 🌳 **Halaman Belakang** — Telusuri jalur tunggul menuju rumah pohon. Kalahkan para penjaga dan bos **Ravel** untuk memutus daya sangkar dan membebaskan Antie.

- **Checkpoint:** Sel kedua pada setiap misi otomatis menyimpan checkpoint.
- **Peningkatan Otomatis:** Nyawa (5 → 7), daya pulsa (1 → 3), dan bahan bakar jetpack (+85 ms/bab) meningkat otomatis seiring progres bab.
- **Penyimpanan:** Tersimpan di `localStorage` dengan kunci `toyheroes.alino.v1`.

---

## 🏗️ Arsitektur

```text
toy-heroes/
├── src/
│   ├── main.ts         # State machine menu, progres, dialog, penyimpanan & lazy-load
│   ├── profile.ts      # Skema profil, localStorage, naskah bab & epilog
│   ├── contracts.ts    # Tipe data inti (Stage, Solid, Controls, Simulation, Fx, SavePoint)
│   ├── session.ts      # Loop simulasi tetap 60 Hz, sinkronisasi aktor, cutscene & marker
│   ├── gameplay.ts     # Dunia fisika Rapier3D, kontroler kinematik, AI musuh & teka-teki
│   ├── world.ts        # Pemuatan GLB ruangan, collider proksi, LOD pohon & instancing rumput
│   ├── actors.ts       # Cache GLB karakter, SkeletonUtils cloning & blending 16 klip animasi
│   ├── props.ts        # Koleksi bintang, ranjau, sakelar, partikel & bayangan kontak
│   ├── cinema.ts       # Renderer WebGL2, kamera orbital anti-clipping, HDR post-processing
│   ├── input.ts        # Abstraksi Keyboard, Mouse, Gamepad API & Touch Virtual Stick
│   ├── ui.ts           # HUD, menu, pengaturan grafis/audio & dialog
│   ├── audio.ts        # Pemutar BGM looping & pool SFX bervariasi pitch
│   └── game.css        # Gaya antarmuka responsif desktop & layar sentuh
├── public/             # Aset runtime (GLB Meshopt, KTX2/JPG, audio MP3, font WOFF2, lisensi)
├── docs/               # Dokumentasi teknis, QA, performa, CHANGELOG & roadmap tugas
├── qa/                 # Skrip uji otomatis Playwright (playthrough, controls, performance)
└── tools/              # Utilitas packaging dan generator laporan QA
```

---

## 🧪 Pengujian & Performa

Pengujian otomatis menggunakan Playwright (Chromium headless) dengan hasil **Lulus 100%** untuk seluruh kampanye, kontrol sentuh, gamepad, dan performa target **60 FPS** (`P95 ~17.1 ms` di 1080p High & emulasi mobile 844×390).

```bash
# Pasang Chromium untuk Playwright (sekali saja)
npx playwright install chromium

# Terminal 1: Jalankan dev server
npm run dev -- --host 127.0.0.1

# Terminal 2: Jalankan uji kontrol & kampanye penuh
npm test

# Uji performa (membutuhkan preview produksi pada port 4274)
npm run preview -- --host 127.0.0.1
npm run qa:performance
```

📚 **Dokumentasi Teknis Lengkap:**
- 📝 [Riwayat Perubahan (CHANGELOG)](docs/CHANGELOG.md)
- 📋 [Audit & Daftar Tugas Pengembangan](docs/task.md)
- 🤖 [Panduan Konteks AI Agent (AGENTS.md)](AGENTS.md)
- 🧍 [Pipeline Karakter Blender](docs/characters.md) · 🏠 [Pemrosesan Dunia 3D](docs/world.md)
- ⚙️ [Aturan Simulasi Fisika](docs/gameplay.md) · 🎥 [Kamera & Pipeline Render](docs/cinema.md)
- ✅ [Laporan Uji Kampanye](docs/qa.md) · 🎮 [Uji Kontrol](docs/controls-test.md) · 📊 [Benchmark Performa](docs/performance.md)

---

## ☁️ Deployment

Proyek siap dideploy sebagai aplikasi statis (termasuk **Vercel** dengan konfigurasi bawaan Vite):
- Output build: `dist/` (jalur relatif `base: './'`).
- Pastikan server menyajikan MIME type standar untuk `.wasm` (`application/wasm`), `.ktx2` (`image/ktx2`), `.glb` (`model/gltf-binary`), dan `.mp3` (`audio/mpeg`) melalui HTTPS dengan kompresi Brotli/gzip.
- Chunk Rapier3D WASM dimuat secara *lazy* saat memulai misi agar halaman menu utama terbuka cepat.

---

## ⚠️ Batas Versi Saat Ini (v1.0.0)

- Kampanye terdiri atas lima area terpisah (belum mendukung jelajah bebas antarlantai secara kontinu).
- Animasi memakai rig mainan tanpa IK adaptif kaki/tangan; kolisi memakai proksi sederhana.
- Dialog disampaikan lewat teks & animasi tanpa sulih suara (*voice-over*); BGM memakai satu trek instrumental berulang.
- Pengujian otomatis dilakukan di Chromium Windows (termasuk emulasi sentuh & gamepad); verifikasi perangkat ponsel fisik, Safari iOS, dan Firefox dijadwalkan pada fase berikutnya (lihat [docs/task.md](docs/task.md)).

---

## 📜 Lisensi & Atribusi

Kode proyek berstatus `UNLICENSED` (privat). Detail asal aset 3D, tekstur CC0 (Poly Haven), SFX CC0 (Freesound/Openverse), font SIL OFL 1.1 (Nunito & Lilita One), serta pustaka open-source (Three.js, Rapier3D, Meshoptimizer, Basis Universal, Lucide) terdokumentasi lengkap di [public/licenses/ASSETS.md](public/licenses/ASSETS.md).
