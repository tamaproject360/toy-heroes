# Kamera dan pencahayaan

Modul `src/cinema.ts` memiliki satu WebGLRenderer dan satu PerspectiveCamera untuk seluruh perjalanan Alino. `setup` mengganti parameter cahaya saat berganti bab atau mengubah pengaturan. Adegan serta aset karakter tetap dikelola oleh pemanggil. Letakkan kanvas selebar dan setinggi viewport dengan CSS karena `resize` hanya mengatur resolusi buffer.

## Kamera

`follow` mengarahkan pandangan sedikit di bawah puncak helm Alino. Gerak vertikal memakai peredaman eksponensial dengan batas pergeseran fokus untuk lompatan dan jatuh. Sinar dari titik pandang ke posisi orbital diuji terhadap kotak tabrakan level yang diperlebar, termasuk posisi pelantar bergerak. Kamera mencari sudut lebih tinggi saat terhalang, mencoba sudut rendah di bawah meja dan memendekkan jarak jika perlu. Jarak pulih bertahap ketika penghalang berlalu. Panggil dengan `snap=true` setelah teleport atau respawn.

`shot` menerima posisi kamera, titik fokus dan sudut pandang vertikal dalam derajat. Saat cutscene, kedalaman fokus diambil dari jarak ke titik tujuan. Lintasan cutscene ditentukan pemanggil dan perlu diperiksa terhadap dekorasi. Pemeriksaan tabrakan kamera mengikuti kotak yang didaftarkan di `stage.solids`, sehingga hiasan tanpa collider dapat menembus bidang dekat.

## Render

- Semua preset memakai pencahayaan arah, pantulan PMREM dari RoomEnvironment Three.js, cahaya langit dan ACES. Debu dirender dengan satu Points dan bergerak di vertex shader.
- Medium dan High memakai target HDR RGBA16F dengan tekstur kedalaman. Satu pass setengah resolusi menggabungkan ambient occlusion berbasis kedalaman dan seleksi sorotan terang. Dua pass blur terpisah pada 1/6 resolusi membentuk bloom. Komposit akhir memproyeksikan cahaya kisi jendela sesuai posisi dunia, menerapkan fokus saat cutscene, gradasi warna dan vignette. Berkas cahaya dalam ruangan memakai bidang transparan. Ini pendekatan visual, bukan simulasi volume penuh.
- High menggunakan shadow map 2048, MSAA hingga 2 sampel pada buffer HDR dan anggaran 2,4 juta piksel. Medium menggunakan shadow map 1024 tanpa MSAA dan anggaran 1,5 juta piksel.
- Low merender langsung ke layar tanpa shadow map dan pass tambahan, dengan anggaran 920 ribu piksel. Auto memilih Low untuk perangkat dengan pointer kasar atau kurang dari enam thread logis, High untuk perangkat lain. Tanpa dukungan EXT_color_buffer_float, semua preset memakai jalur Low.
- Rasio piksel awal dibatasi 1,8 dan anggaran preset. Setiap 2,4 detik, resolusi dapat berkurang sampai 62% dari skala awal dan meningkat kembali perlahan. Pengukuran bergantung pada interval frame aktual yang diteruskan ke `render(dt)`. Penghitung draw call direset sebelum render dunia sehingga menyertakan seluruh pass.

## Pemeriksaan visual

Tampilan dunia dan Alino diuji melalui Playwright Chromium dengan GPU AMD Radeon 780M. Pratinjau tahap produksi mencakup lima level pada 1280 × 720 dan berbagai posisi pada viewport 844 × 390. Gambar `qa/lighting-phone.jpg` menunjukkan tinjauan kamera terpisah sebelum integrasi HUD, item dan musuh. Viewport kecil memakai GPU komputer yang sama. Laporan QA permainan terintegrasi menjadi acuan performa.
