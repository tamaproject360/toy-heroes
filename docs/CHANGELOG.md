# 📝 Changelog — Toy Heroes (Petualangan Alino)

Semua perubahan penting pada proyek **Toy Heroes** dicatat pada dokumen ini.

Format mengacu pada [Keep a Changelog](https://keepachangelog.com/id/1.1.0/), dan proyek ini mengikuti prinsip [Semantic Versioning](https://semver.org/lang/id/).

---

## [Unreleased]

### Added
- Menambahkan dokumentasi standar industri pada `README.md` lengkap dengan badge, emoticon, galeri screenshot 7 adegan gim, panduan instalasi, kontrol, dan arsitektur.
- Menambahkan `docs/screenshots/` berisi 7 tangkapan layar teroptimasi (menu utama, Misi 1–5, dan epilog penyelamatan).
- Menambahkan `docs/CHANGELOG.md` untuk pelacakan riwayat perubahan terstruktur.
- Menambahkan `AGENTS.md` sebagai panduan konteks arsitektur, konvensi kode, tooling, dan kebijakan pembaruan dokumentasi untuk AI coding agents.
- Menambahkan `docs/task.md` berisi hasil audit kode dan roadmap pengembangan lengkap dalam format tabel terorganisir.
- Konfigurasi deployment produksi ke Vercel (`https://toyheroes.vercel.app`) via `vercel.json` (MIME `.ktx2`/`.glb`/`.wasm` + cache immutable) dan sinkronisasi repositori GitHub (`https://github.com/tamaproject360/toy-heroes.git`).

---

## [1.0.0] - 2026-12-30

Rilis perdana **Toy Heroes — Petualangan Alino**, gim petualangan platformer 3D berbahasa Indonesia berbasis WebGL 2 & WebAssembly.

### Added
- **Kampanye 5 Misi Lengkap:**
  - Misi 1: *Kamar Antie* — Eksplorasi vertikal, 3 sel energi bintang, checkpoint, pemindai jejak bulu logam.
  - Misi 2: *Ruang Keluarga* — Ranjau mainan bergerak dan pertarungan melawan 2 kumbang penjaga.
  - Misi 3: *Ruang Makan* — Mekanik magnet (dorong & tarik kubus dinamis ke pelat sensor).
  - Misi 4: *Dapur* — Pelantar bergerak, sakelar pemanggang beraktivasi pulsa, permukaan lantai es licin, dan penjaga dapur (mini-boss).
  - Misi 5: *Halaman Belakang* — Jalur tunggul, rumah pohon, pertarungan bos **Ravel**, pembebasan Antie, dan cutscene epilog waktu nyata.
- **Simulasi Fisika 60 Hz (`src/gameplay.ts`):**
  - Integrasi `@dimforge/rapier3d-compat` (WASM) dengan kapsul kinematik Alino (1 unit = 22 cm).
  - Sistem *coyote time* (120 ms), *jump buffering* (140 ms), lompat ganda, panjat tepian (*ledge climb*), jetpack isi ulang, dodge/elak, pulsa energi 360°, pemindai jarak (cm), dan progresi status otomatis antarbab.
- **Pipeline Rendering & Kamera (`src/cinema.ts`):**
  - Renderer WebGL 2 dengan preset grafis `auto`, `low`, `medium`, dan `high`.
  - Pipeline HDR RGBA16F dengan ambient occlusion berbasis kedalaman, bloom dua pass, proyeksi cahaya kisi jendela, vignette, dan resolusi adaptif otomatis.
  - Kamera orbital anti-clipping terhadap `stage.solids` dan kamera cutscene dengan depth-of-field.
- **Aset 3D & Animasi (`src/actors.ts`, `src/world.ts`, `src/props.ts`):**
  - 6 model karakter GLB berkompresi Meshopt (`alino`, `alinoMobile`, `antie`, `boss`, `buddy`, `enemy`) dengan hingga 16 klip animasi per karakter dan kloning rangka `SkeletonUtils`.
  - 5 paket ruangan Meshopt (`room1.glb` – `room5.glb`), tekstur lantai KTX2 Basis Universal (fallback JPEG), LOD kanopi pohon, dan rumput `InstancedMesh` beranimasi angin.
- **Kontrol & Antarmuka (`src/input.ts`, `src/ui.ts`, `src/game.css`, `src/profile.ts`):**
  - Dukungan penuh Keyboard + Mouse, Gamepad API standar, dan Layar Sentuh (stik virtual + tombol aksi responsif).
  - Sistem simpanan lokal `localStorage` (`toyheroes.alino.v1`) dengan checkpoint otomatis pada sel kedua tiap misi.
- **Audio (`src/audio.ts`):**
  - BGM instrumental orisinal (`orbit.mp3`) dan 9 efek suara dengan variasi pitch dinamis serta kontrol volume terpisah.
- **Quality Assurance & Dokumentasi Teknis:**
  - Suite uji otomatis Playwright: `qa/playthrough.mjs` (kampanye penuh 96,12 detik), `qa/controls.mjs` (sentuh & gamepad), dan `qa/performance.mjs` (60 FPS pada 1080p & 844×390).
  - Dokumentasi teknis: `docs/characters.md`, `docs/world.md`, `docs/gameplay.md`, `docs/cinema.md`, `docs/qa.md`, `docs/controls-test.md`, `docs/performance.md`, dan `public/licenses/ASSETS.md`.

### Fixed
- Memperbaiki sudut kamera pembuka Misi 5 (*Halaman Belakang*) agar menampilkan kedua lantai rumah secara utuh.
- Menyembunyikan koleksi bintang di belakang helm Alino saat pengambilan gambar close-up pembuka di Misi 1.
- Menyempurnakan framing kamera intro Misi 2–4 untuk memperkenalkan kumbang penjaga, kubus magnet, dan pemanggang secara jelas.
- Mempersingkat petunjuk kontrol awal dan menyesuaikan margin penanda tujuan dari tepi layar sentuh.
