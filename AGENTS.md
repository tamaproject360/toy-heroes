# 🤖 AGENTS.md — Panduan Konteks & Aturan untuk AI Agent

Dokumen ini memberikan konteks lengkap bagi AI coding agent agar memahami arsitektur, struktur proyek, tooling, konvensi pengembangan, serta **kewajiban pembaruan dokumentasi** pada proyek **Toy Heroes — Petualangan Alino**.

---

## 1. Ringkasan Proyek

- **Nama:** Toy Heroes — Petualangan Alino (`toy-heroes`)
- **Genre:** 3D Action-Adventure Platformer (WebGL 2 + WebAssembly)
- **Bahasa UI & Narasi:** Bahasa Indonesia (`lang="id"`)
- **Skala Dunia:** `1 unit Three.js / Rapier = 22 cm` (tinggi Alino sampai puncak helm = `1.0 unit`).
- **Kampanye:** 5 misi independen (`id: 1..5`: Kamar Antie, Ruang Keluarga, Ruang Makan, Dapur, Halaman Belakang) dengan cutscene intro, checkpoint, bos Ravel, dan epilog waktu nyata.
- **Repositori:** `https://github.com/tamaproject360/toy-heroes.git`
- **Produksi:** `https://toyheroes.vercel.app`

---

## 2. Tech Stack & Tooling

| Kategori | Teknologi / Tool | Catatan |
| --- | --- | --- |
| **Bahasa** | TypeScript (`7.1.x`, strict) | Kompilasi dicek lewat `tsc --noEmit` |
| **Bundler** | Vite (`8.4.x`, Rolldown) | `base: './'`, chunk manual `physics` (Rapier) & `engine` (Three.js) |
| **3D Engine** | Three.js (`0.188.x`) | WebGL 2, PMREM `RoomEnvironment`, HDR `RGBA16F`, `KTX2Loader`, `GLTFLoader` |
| **Physics** | `@dimforge/rapier3d-compat` (`0.21.x`) | WASM fixed-timestep `1/60s`, karakter kinematik + benda dinamis (kubus) |
| **UI & Ikon** | Vanilla DOM/CSS + `lucide` | Tanpa framework frontend berat; font lokal WOFF2 (`Nunito`, `Lilita One`) |
| **Aset 3D** | Blender 5.3 + Meshopt + Basis Universal (KTX2) | Skrip produksi di `art/characters/` & `art/world/` |
| **Testing / QA** | Playwright (`1.66.x`) + Chromium | `qa/playthrough.mjs`, `qa/controls.mjs`, `qa/performance.mjs` |
| **Image Tool** | `sharp` | Optimasi tekstur/screenshot |

---

## 3. Struktur Direktori & Arsitektur Modul

```text
toy-heroes/
├── index.html              # Entry HTML, preload keyart, canvas #scene & container #ui
├── vite.config.ts          # Konfigurasi Vite, manualChunks, server.fs.allow
├── tsconfig.json           # Konfigurasi TypeScript
├── package.json            # Skrip dev, build, preview, test, qa:*
├── README.md               # Dokumentasi publik utama + galeri screenshot
├── AGENTS.md               # Dokumen panduan AI agent ini
├── src/
│   ├── contracts.ts        # Sumber kebenaran tipe data: V, Solid, Stage, Controls, Foe, Fx, Simulation, SavePoint
│   ├── main.ts             # Entry point, state machine layar, lazy-load Cinema/Session, loop rAF, window.__toy (DEV)
│   ├── profile.ts          # Profil pemain, localStorage ('toyheroes.alino.v1'), data 5 bab & epilog
│   ├── session.ts          # Orkestrasi satu sesi misi: fixed-step 60Hz, sinkronisasi aktor/props, kamera cutscene & marker
│   ├── gameplay.ts         # Dunia fisika Rapier, kinematik Alino, AI musuh (enemy/mini/boss), puzzle magnet/sakelar, save/respawn
│   ├── world.ts            # Loader GLB ruangan (room1..5), definisi Stage (solids, cells, enemies, hazards), LOD & instancing
│   ├── actors.ts           # Loader & cache GLB karakter, pemilihan alinoMobile.glb, SkeletonUtils clone, animasi blending
│   ├── props.ts            # Visual item koleksi, sakelar, pelat magnet, ranjau, kolam partikel, bayangan kontak
│   ├── cinema.ts           # WebGLRenderer tunggal, PerspectiveCamera, follow/shot camera, HDR AO/Bloom, resolusi adaptif
│   ├── input.ts            # Input terpadu Keyboard, Mouse orbit/zoom, Gamepad API, Touch virtual stick & tombol
│   ├── ui.ts               # Render layar (menu, loading, intro, playing/HUD, paused, settings, help, stages, lost, victory, finale, ending, error)
│   ├── audio.ts            # BGM looping (orbit.mp3) & pool SFX dengan variasi pitch dan jeda otomatis saat tab tersembunyi
│   └── game.css            # Styling HUD, menu, transisi, dan layout responsif mobile/desktop
├── public/                 # Aset statis runtime (audio/, fonts/, licenses/, models/, world/, keyart.webp, logo.webp, planet.svg)
├── docs/                   # Dokumentasi teknis, CHANGELOG.md, task.md, screenshots/, laporan QA
├── qa/                     # Skrip pengujian otomatis Playwright
└── tools/                  # Skrip packaging & pembuat laporan (report.mjs, package.py)
```

### ⚠️ Catatan Khusus Lingkungan Lokal Windows
Pada mesin pengembangan asli, beberapa folder besar (`art`, `dist`, `node_modules`, `output`, `public`, `qa`, `release`) dapat berupa **Windows Junction** ke drive lain karena keterbatasan ruang disk pada drive `D:`. Selalu pastikan perintah `git`, `vite`, dan skrip Node tidak merusak target junction atau menulis file raksasa ke partisi yang penuh.

---

## 4. Konvensi & Kontrak Teknis Penting

1. **Fixed-Timestep Simulation (`1/60s`):**
   - `Simulation.step(1/60, input)` dipanggil dari akumulator waktu tetap di `src/session.ts` (`bank` dibatasi `0.15s`).
   - Input aksi satu-frame (`jump`, `pulse`, `scan`, `dash`) hanya aktif pada tick pertama penekanan (`edge` di `src/input.ts`).
   - Array `Fx[]` yang dikembalikan `step()` dipakai ulang — konsumsi segera di dalam loop sebelum tick berikutnya.
2. **Manajemen Memori & Lifecycle:**
   - Saat keluar dari misi atau berpindah bab, selalu panggil `Session.dispose()` yang membersihkan `world`, `props`, `actors`, dan dunia fisika `sim.dispose()`.
   - Model karakter di-cache di `src/actors.ts` dan dikloning menggunakan `SkeletonUtils.clone` agar geometri/material berbagi memori.
3. **Read-Only QA Hook (`window.__toy`):**
   - Hanya tersedia saat `import.meta.env.DEV`.
   - **Dilarang** menambahkan setter, cheat, atau shortcut state pada `window.__toy`. Pengujian Playwright harus menggerakkan Alino murni melalui input browser/gamepad.
4. **Kompatibilitas WebGL & Mobile:**
   - Jika `EXT_color_buffer_float` tidak tersedia, `src/cinema.ts` otomatis turun ke jalur `low`.
   - Perangkat layar sentuh dengan sisi terpanjang ≤ 1200 CSS px otomatis memuat `alinoMobile.glb`.
   - `vite.config.ts` mempertahankan `base: './'` agar build dapat berjalan di root maupun subdirektori statis.

---

## 5. Perintah Utama (Workflow)

```bash
npm run dev -- --host 127.0.0.1      # Server pengembangan (port 4273)
npm run build                        # Type-check (tsc --noEmit) + Vite production build
npm run preview -- --host 127.0.0.1  # Preview build produksi (port 4274)
npm test                             # Jalankan qa/controls.mjs & qa/playthrough.mjs (butuh dev server 4273)
npm run qa:performance               # Ukur FPS & load time (butuh preview server 4274)
```

---

## 6. Kebijakan Pembaruan Dokumentasi (WAJIB untuk AI Agent)

Setiap kali AI agent melakukan perubahan pada kode, fitur, perbaikan bug, performa, atau konfigurasi, **WAJIB** memperbarui dokumentasi terkait sebelum menyelesaikan tugas:

1. **`docs/CHANGELOG.md`:**
   - Tambahkan entri ringkas dan jelas di bawah bagian `## [Unreleased]` dengan kategori yang sesuai (`Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`, atau `Performance`).
   - Saat rilis versi baru, pindahkan isi `[Unreleased]` ke heading versi baru `[X.Y.Z] - YYYY-MM-DD` dan perbarui versi di `package.json` serta badge versi di `README.md`.
2. **`docs/task.md`:**
   - Perbarui kolom **Status** (`Todo` → `In Progress` → `Done`) untuk setiap tugas yang dikerjakan.
   - Tambahkan baris tugas baru jika ditemukan *technical debt*, bug, atau kebutuhan fitur baru selama audit/pengembangan.
3. **`README.md`:**
   - Perbarui jika ada perubahan pada kontrol, fitur utama, rute misi, perintah CLI, prasyarat sistem, URL live demo, atau screenshot tampilan baru.
4. **`AGENTS.md`:**
   - Perbarui jika ada penambahan/penghapusan modul di `src/`, perubahan arsitektur, perubahan skrip `package.json`, atau perubahan konvensi pengujian.
5. **Dokumentasi Teknis Spesifik (`docs/gameplay.md`, `docs/cinema.md`, `docs/world.md`, `docs/characters.md`, `docs/qa.md`, `docs/performance.md`):**
   - Perbarui file yang relevan bila konstanta fisika, pipeline render, aset 3D, atau hasil uji QA berubah.

---

## 7. Checklist Verifikasi Sebelum Commit / Deploy

- [ ] `npm run build` lulus tanpa error TypeScript maupun Vite.
- [ ] Tidak ada error konsol atau HTTP 4xx/5xx saat diuji di browser.
- [ ] Perubahan kontrol/gameplay diverifikasi lewat `npm test` (jika memodifikasi `src/gameplay.ts`, `src/world.ts`, `src/input.ts`, atau `src/ui.ts`).
- [ ] `docs/CHANGELOG.md` dan `docs/task.md` sudah diperbarui sesuai perubahan yang dibuat.
- [ ] Tidak ada file sementara, log, atau aset mentah besar yang ikut ter-commit secara tidak sengaja (cek `.gitignore`).
