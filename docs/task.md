# 📋 Audit & Daftar Tugas Pengembangan — Toy Heroes

Dokumen ini memuat hasil audit menyeluruh terhadap kode sumber, aset, kualitas, performa, serta pemetaan rencana pengembangan (**Toy Heroes — Petualangan Alino**) yang terorganisir berdasarkan **Phase** dan **Prioritas**.

> **Terakhir diperbarui:** 2026-12-30  
> **Versi Saat Ini:** `v1.0.0`

---

## 🔍 Ringkasan Hasil Audit Kode & Proyek

| Area Audit | Kondisi Saat Ini (`v1.0.0`) | Temuan & Peluang Pengembangan |
| --- | --- | --- |
| **Arsitektur & Kode (`src/`)** | Sangat modular (13 modul TS/CSS, strict TypeScript, zero framework overhead, fixed 60 Hz loop). | Belum ada unit test terpisah (Vitest) untuk `gameplay.ts`/`profile.ts`; belum ada error boundary/telemetry untuk kegagalan WebGL context lost. |
| **Performa & Bundle** | 60 FPS stabil di desktop 1080p & emulasi mobile; lazy-load `Cinema`/`Session`. | Chunk Rapier3D WASM ~4,33 MB uncompresed; perlu konfigurasi header cache & Brotli optimal (`vercel.json`), preload bertahap antar-bab, dan pengujian ponsel fisik. |
| **Gameplay & Dunia 3D** | 5 misi lengkap, 3 jenis musuh, puzzle magnet & sakelar, checkpoint & progresi otomatis. | Kolisi proksi sederhana kadang membuat kamera merapat ke perabot; belum ada mode *Time Attack* / *Collectibles* tambahan / tingkat kesulitan (*difficulty*). |
| **Audio & Narasi** | 1 BGM instrumental berulang (64 dtk) + 9 SFX dengan pitch variation; teks dialog ID. | Belum ada variasi BGM per ruangan/bos, belum ada opsi subtitle/bahasa Inggris (i18n), dan belum ada sulih suara/efek vokal mainan. |
| **UX, A11y & Cross-Browser** | Mendukung Keyboard, Gamepad, dan Touch; responsif lanskap & potret. | Belum teruji pada Safari iOS & Firefox; belum ada kustomisasi remapping tombol, opsi sensitivitas kamera, dan mode aksesibilitas (high contrast / reduced motion). |
| **DevOps & Dokumentasi** | Build lokal & Playwright QA lulus; `README.md`, `CHANGELOG.md`, `AGENTS.md`, `task.md` lengkap. | Belum ada pipeline CI/CD GitHub Actions (otomatis `tsc` + `build` + Playwright smoke test pada PR) dan konfigurasi PWA offline. |

---

## 🗂️ Daftar Tugas Pengembangan (Tasklist)

**Keterangan Status:** `Done` · `In Progress` · `Todo`  
**Keterangan Prioritas:** `P0 (Kritis)` · `P1 (Tinggi)` · `P2 (Sedang)` · `P3 (Rendah)`

| No | Tugas | Status | Prioritas | Phase |
| :---: | --- | :---: | :---: | --- |
| 1 | Implementasi core engine 3D (Three.js + Rapier3D WASM fixed-step 60 Hz) | Done | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 2 | Implementasi 5 misi kampanye lengkap (Kamar Antie s.d. Halaman Belakang) & epilog | Done | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 3 | Integrasi aset karakter GLB Meshopt (6 karakter, hingga 16 klip animasi) & `alinoMobile.glb` | Done | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 4 | Integrasi aset dunia 5 ruangan Meshopt, tekstur KTX2 Basis Universal & fallback JPEG | Done | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 5 | Sistem kontrol multi-perangkat (Keyboard/Mouse, Gamepad API, Touch virtual stick) | Done | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 6 | Sistem penyimpanan lokal (`localStorage`), checkpoint otomatis & pemilihan misi | Done | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 7 | Pengujian otomatis Playwright (playthrough penuh, kontrol sentuh/gamepad, benchmark FPS) | Done | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 8 | Penyusunan dokumentasi standar industri (`README.md` + screenshot, `CHANGELOG.md`, `AGENTS.md`, `task.md`) | Done | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 9 | Publikasi repositori ke GitHub (`tamaproject360/toy-heroes`) & deploy produksi Vercel (`toyheroes.vercel.app`) | In Progress | P0 (Kritis) | Phase 1: Foundation & v1.0 |
| 10 | Tambah `vercel.json` untuk header MIME (`.ktx2`, `.wasm`, `.glb`), caching aset immutable & CSP aman | Todo | P1 (Tinggi) | Phase 2: Stabilisasi & Kompatibilitas |
| 11 | Tangani event `webglcontextlost` dan `webglcontextrestored` secara graceful di `src/cinema.ts` | Todo | P1 (Tinggi) | Phase 2: Stabilisasi & Kompatibilitas |
| 12 | Verifikasi & perbaikan kompatibilitas lintas browser (Firefox desktop, Safari macOS, Safari iOS, Chrome Android fisik) | Todo | P1 (Tinggi) | Phase 2: Stabilisasi & Kompatibilitas |
| 13 | Perbaiki orientasi layar sentuh: tampilkan prompt ramah untuk memutar perangkat ke lanskap saat potret | Todo | P1 (Tinggi) | Phase 2: Stabilisasi & Kompatibilitas |
| 14 | Tambah pengaturan sensitivitas kamera (mouse/touch/gamepad) dan opsi invert Y-axis di menu Pengaturan | Todo | P1 (Tinggi) | Phase 2: Stabilisasi & Kompatibilitas |
| 15 | Haluskan kolisi kamera pada `src/cinema.ts` untuk mengurangi snapping saat dekat perabot kecil | Todo | P2 (Sedang) | Phase 2: Stabilisasi & Kompatibilitas |
| 16 | Tambah fitur reset progres / hapus simpanan (dengan dialog konfirmasi) di menu Pengaturan | Todo | P2 (Sedang) | Phase 2: Stabilisasi & Kompatibilitas |
| 17 | Tambah preloading cerdas (background prefetch) aset ruangan bab berikutnya saat pemain mendekati akhir misi | Todo | P1 (Tinggi) | Phase 3: Performa & Optimasi Aset |
| 18 | Audit dan kompresi lanjutan ukuran bundle (analisis `rollup-plugin-visualizer`, tree-shaking Three.js) | Todo | P2 (Sedang) | Phase 3: Performa & Optimasi Aset |
| 19 | Optimasi anggaran piksel & thermal throttling pada ponsel fisik kelas menengah (target stabil ≥ 30–60 FPS) | Todo | P1 (Tinggi) | Phase 3: Performa & Optimasi Aset |
| 20 | Tambah dukungan PWA (*Progressive Web App*: `manifest.webmanifest` + Service Worker) agar bisa dimainkan offline | Todo | P2 (Sedang) | Phase 3: Performa & Optimasi Aset |
| 21 | Implementasi sistem *object pooling* tambahan untuk efek visual agar alokasi GC per frame mendekati nol | Todo | P3 (Rendah) | Phase 3: Performa & Optimasi Aset |
| 22 | Tambah variasi BGM per zona (tema tenang kamar, tema eksplorasi ruangan, dan tema intens pertarungan bos Ravel) | Todo | P1 (Tinggi) | Phase 4: Audio, Narasi & Aksesibilitas |
| 23 | Tambah efek suara vokal mainan (*toy chirp/blip*) pada dialog cutscene agar cerita terasa lebih hidup | Todo | P2 (Sedang) | Phase 4: Audio, Narasi & Aksesibilitas |
| 24 | Tambah dukungan multibahasa (i18n: Bahasa Indonesia & Bahasa Inggris) dengan pemilih bahasa di Pengaturan | Todo | P2 (Sedang) | Phase 4: Audio, Narasi & Aksesibilitas |
| 25 | Tambah opsi aksesibilitas: ukuran teks dialog, mode kontras tinggi untuk indikator serangan, dan *reduced motion* | Todo | P2 (Sedang) | Phase 4: Audio, Narasi & Aksesibilitas |
| 26 | Tambah dukungan *haptic feedback* (Gamepad vibration & Vibration API pada perangkat sentuh saat kena hit/pulsa) | Todo | P3 (Rendah) | Phase 4: Audio, Narasi & Aksesibilitas |
| 27 | Tambah mode *Time Attack* / catatan waktu terbaik (*best time*) per misi yang tersimpan di profil | Todo | P2 (Sedang) | Phase 5: Ekspansi Gameplay & Konten |
| 28 | Tambah koleksi rahasia tambahan (misal: *Stiker Planet* tersembunyi di setiap ruangan) untuk nilai replay | Todo | P2 (Sedang) | Phase 5: Ekspansi Gameplay & Konten |
| 29 | Tambah pilihan tingkat kesulitan (*Santai*, *Normal*, *Tantangan*) yang memengaruhi HP & agresivitas musuh | Todo | P2 (Sedang) | Phase 5: Ekspansi Gameplay & Konten |
| 30 | Tingkatkan variasi pola serangan bos Ravel (fase serangan proyektil bulu logam & indikator arena lebih dinamis) | Todo | P2 (Sedang) | Phase 5: Ekspansi Gameplay & Konten |
| 31 | Tambah *Photo Mode* sederhana (jeda kamera bebas + sembunyikan HUD) untuk menangkap momen di dunia mainan | Todo | P3 (Rendah) | Phase 5: Ekspansi Gameplay & Konten |
| 32 | Tambah mode *Boss Rush* yang terbuka setelah menamatkan seluruh 5 misi kampanye | Todo | P3 (Rendah) | Phase 5: Ekspansi Gameplay & Konten |
| 33 | Tambah kustomisasi remapping tombol keyboard & layout tombol sentuh | Todo | P3 (Rendah) | Phase 5: Ekspansi Gameplay & Konten |
| 34 | Setup GitHub Actions CI/CD (otomatis `npm ci`, `tsc --noEmit`, `npm run build`, dan preview deployment check) | Todo | P1 (Tinggi) | Phase 6: DevOps, Testing & Observability |
| 35 | Tambah unit test (Vitest) untuk logika murni (`src/profile.ts`, `src/contracts.ts`, dan skenario simulasi `src/gameplay.ts`) | Todo | P2 (Sedang) | Phase 6: DevOps, Testing & Observability |
| 36 | Tambah ekspor/impor file simpanan JSON agar pemain dapat mencadangkan progres lintas perangkat | Todo | P3 (Rendah) | Phase 6: DevOps, Testing & Observability |
| 37 | Integrasi analitik privasi-ramah (misal: Vercel Analytics / Speed Insights) untuk memantau Web Vitals & rasio penyelesaian misi | Todo | P3 (Rendah) | Phase 6: DevOps, Testing & Observability |

---

## 📊 Ringkasan Progres per Phase

| Phase | Fokus Utama | Selesai | Sedang Berjalan | Belum Mulai | Total |
| --- | --- | :---: | :---: | :---: | :---: |
| **Phase 1** | Foundation & Rilis v1.0 | 8 | 1 | 0 | **9** |
| **Phase 2** | Stabilisasi & Kompatibilitas Lintas Browser | 0 | 0 | 7 | **7** |
| **Phase 3** | Performa, Optimasi Aset & PWA | 0 | 0 | 5 | **5** |
| **Phase 4** | Audio, Narasi & Aksesibilitas | 0 | 0 | 5 | **5** |
| **Phase 5** | Ekspansi Gameplay & Konten Replay | 0 | 0 | 7 | **7** |
| **Phase 6** | DevOps, Unit Testing & Observability | 0 | 0 | 4 | **4** |
| **Total** | | **8** | **1** | **28** | **37** |
