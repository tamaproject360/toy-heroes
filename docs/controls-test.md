# Pengujian kontrol Toy Heroes

Playwright menjalankan Chromium 161.0.8219.4 secara headless di Windows. Pengujian berlangsung di Kamar Antie melalui server pengembangan. Semua tindakan masuk melalui peristiwa browser atau Gamepad API. Skrip hanya membaca posisi dan status simulasi untuk memeriksa hasil.

| Konfigurasi | Hasil |
| --- | --- |
| Ponsel lanskap 844 × 390, DPR 2 | Lulus. Menu utama, pemilihan grafis rendah, cutscene, tombol lewati, joystick, lompat, orbit, pemindai, pulsa, elak, jetpack, jeda dan lanjut. |
| Rotasi ke 390 × 844, 640 × 360, lalu 1024 × 768 | Lulus. Semua tombol permainan tetap berada di dalam viewport setelah ukuran diubah. |
| Gamepad standar simulasi, 1280 × 720 | Lulus. D-pad, A dan B membuka lalu menutup pemilihan misi. A memulai misi, melewati cutscene dan memicu lompatan. Stik kiri menggerakkan Alino. Y memindai, X menyerang, Start menjeda dan melanjutkan. |

### Pengamatan pada pengujian pertama

Dalam gerakan dua jari yang dikirim melalui Chrome DevTools Protocol, koordinat Z Alino berubah dari 6,00 menjadi 5,84 dan ketinggian kaki berubah dari 0,006 menjadi 0,421 unit. Setelah kamera digeser 120 piksel, posisi horizontal penanda tujuan berubah dari 358 menjadi 224 piksel. Jetpack menurunkan energi hingga sekitar 71%. Waktu simulasi berhenti saat menu jeda dibuka. Pada pengujian gamepad, Z berubah dari 6,00 menjadi 5,19 dan ketinggian kaki mencapai 0,507 unit saat sampel diambil.

Tidak ada galat JavaScript atau galat konsol pada putaran ini. Angka posisi dan energi dipengaruhi waktu pengambilan sampel. Pengujian ini tidak mengukur FPS atau latensi perangkat fisik. Pengujian Gamepad API menggunakan objek simulasi dengan pemetaan standar. Pengujian ponsel memakai mesin Chromium desktop dengan emulasi layar sentuh dan tidak mencakup Safari iOS, kinerja GPU ponsel, getaran, atau koneksi kontroler fisik.

### Menjalankan ulang

Dari folder proyek, jalankan `npm run dev -- --host 127.0.0.1`. Jalankan `node qa/controls.mjs` di terminal lain. Playwright memerlukan instalasi Chromium yang bisa disiapkan dengan `npx playwright install chromium`. Untuk alamat pengembangan lain, atur variabel lingkungan `GAME_URL`. Skrip memerlukan pembacaan status khusus mode pengembangan dan menyimpan tangkapan layar di [output/playwright/controls](../output/playwright/controls/).
