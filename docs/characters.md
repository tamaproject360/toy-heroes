# Karakter Toy Heroes

Model, armature, warna, dan gerakan dibuat untuk proyek ini menggunakan Blender Python. Sepuluh JPEG Alino dari folder pengguna `Downloads/alino` menjadi acuan. Tampak depan menentukan proporsi, mata, tiga sakelar dan lencana planet. Foto profil serta belakang menentukan bukaan helm, engsel, selang, antena dan dua pendorong. Ada perbedaan bentuk panel dada antargambar. Model memakai satu konfigurasi yang sama saat dilihat dari semua sudut. Tidak ada gambar referensi yang disematkan sebagai tekstur.

Antie mengenakan sweter bermotif planet yang sama dengan lambang Alino. Pendamping kelinci, kumbang dan burung berjubah memakai kunci pemutar sebagai penanda mainan mekanis. Seluruh aset karakter pendukung orisinal. Tidak ada model, gerakan, atau gambar stok pihak ketiga pada berkas karakter.

## Isi aset

Sumber berada di `art/characters`. Setiap model memiliki satu mesh berkulit, satu armature dan satu GLB berkompresi Meshopt di `public/models`. Angka pada tabel diambil dari ekspor terakhir dan pengujian Chromium.

| Model | Segitiga | Sendi | Material | Klip | Ukuran GLB |
|---|---:|---:|---:|---:|---:|
| [Alino](../art/characters/alino.png) | 70.872 | 18 | 6 | 16 | 1.208.092 B |
| [Alino untuk ponsel](../art/characters/alinoMobile.png) | 35.692 | 18 | 6 | 16 | 782.276 B |
| [Antie](../art/characters/antie.png) | 21.612 | 16 | 4 | 8 | 448.732 B |
| [Burung berjubah](../art/characters/boss.png) | 20.800 | 13 | 4 | 9 | 431.964 B |
| [Kelinci](../art/characters/buddy.png) | 8.044 | 10 | 4 | 8 | 202.264 B |
| [Kumbang](../art/characters/enemy.png) | 6.908 | 8 | 4 | 9 | 161.964 B |

Satu unit tinggi mewakili Alino sampai puncak helm. Kaki berada di titik asal dan karakter menghadap +Z setelah ekspor. Skala karakter lain diatur oleh sesi permainan. Setiap komponen memakai koordinat UV parametrik dengan petak terpisah. Warna dan ambient occlusion tersimpan di atribut vertex `Paint`. Panggangannya memakai 28 sinar per simpul pada permukaan nonreflektif. Visor transparan dihitung dari sudut pandang dan pantulan cahaya sintetis. Tepi terbuka pada mesh Alino terdapat di sambungan visor ke bingkai. 

## Animasi dan pemuatan

`src/actors.ts` mengambil GLB saat diperlukan, menyimpan hasil pemuatan, dan menggandakan rangka menggunakan SkeletonUtils. Geometri dan material dapat dipakai bersama. Saat pemuatan pertama, perangkat berpenunjuk utama kasar dengan sisi viewport terpanjang hingga 1.200 piksel CSS mengambil `alinoMobile.glb`. Mengubah orientasi tidak menukar rangka aktif.

Panggil `Actor.load('alino')`, tambahkan properti `root` ke scene, lalu panggil `update(dt, state)` dengan selang waktu dalam detik. Posisi dan arah dikendalikan oleh simulasi. Pergantian klip memakai pembauran 55 ms untuk gerakan sekali putar dan 125 ms untuk gerakan berulang.

- Semua karakter memiliki `idle`, `walk`, `run`, `jump`, `attack`, `hit`, `defeat` dan `victory`.
- Alino juga memiliki `double`, `landing`, `climbing`, `grabbing`, `pushing`, `pulling`, `jetpack` dan `dodge`.
- Kumbang dan burung memiliki `windup` untuk memberi isyarat menjelang serangan.

Gerak wajah memakai sendi mata, alis dan senyum. Skinning mengikat setiap bagian mainan ke satu sendi. Animasi berjalan di tempat tanpa IK adaptif. Kaki dapat sedikit bergeser saat kecepatan berubah dan tangan tidak menempel persis pada semua tepian.

## Produksi ulang dan pemeriksaan

Jalankan di direktori proyek. Blender 5.3 dengan eksportir glTF dan Meshopt bawaan digunakan untuk ekspor ini. Skrip menulis ulang berkas sumber dan GLB bernama sama. Simpan perubahan manual pada berkas terpisah sebelum menjalankannya.

```powershell
$blender = "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
& $blender -b --factory-startup --python-exit-code 1 -P art/characters/cast.py
node --preserve-symlinks-main art/characters/check.mjs
```

Untuk membangun sebagian model, tambahkan `-- alino alinoMobile` atau nama lain setelah `cast.py`. Untuk melihat sampel pose, jalankan `node --preserve-symlinks-main art/characters/check.mjs alino_run_0.11 alino_attack_0.14 alino_victory_0.3`.

Pengujian Playwright memuat keenam berkas melalui Three.js, memastikan GLB yang dipilih sesuai viewport, menelusuri setiap klip dalam 32 langkah, memeriksa matriks tulang, dan mengambil tiga sudut pandang. Tampilan sentuh diuji melalui emulasi Chromium. Pemeriksaan ini tidak mengukur kecepatan perangkat fisik.

Jika paket lokal `blender-asset-qa` tersedia di `~/.codex/skills/blender/pack`, skrip ekspor juga menyimpan laporan `*.qa.json`. Skrip opsional `technical_review.py` memakai paket yang sama untuk menghasilkan lembar pemeriksaan Workbench dalam `art/characters/review`. Keenam mesh lolos profil game. Laporan mencatat tiga pasang segitiga internal saling membelakangi pada versi ponsel dan dua pada burung. Permukaan ini berada di pertemuan komponen tertutup dan dipertahankan agar setiap bagian tetap utuh ketika bergerak. Tidak ada z-fighting atau simpul tanpa bobot yang terdeteksi pada pose dasar.

