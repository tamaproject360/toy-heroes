# Performa Toy Heroes

Sampel lokal memakai build produksi melalui Vite Preview, Chromium 161.0.8219.4 headless, Windows, AMD Ryzen 7 8845HS w/ Radeon 780M Graphics. WebGL melaporkan ANGLE (AMD, AMD Radeon(TM) 780M Graphics (0x00001900) Direct3D11 vs_5_0 ps_5_0, D3D11). Skrip membuka konteks baru untuk setiap sampel dari data penyimpanan yang diperoleh setelah kampanye selesai. Pengukuran dimulai setelah cutscene dilewati dan masa pemanasan 2,65 detik.

| Misi | Viewport | Grafis | Buffer akhir | Waktu muat | Sampel | FPS | P95 per bingkai |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 1920 × 1080 | high | 1920x1080 | 2378 ms | 391 | 60 | 17.2 ms |
| 1 | 1920 × 1080 | medium | 1632x918 | 1183 ms | 391 | 60 | 17.1 ms |
| 1 | 1920 × 1080 | low | 1278x719 | 1840 ms | 388 | 59.7 | 17.1 ms |
| 5 | 1920 × 1080 | high | 1920x1080 | 1878 ms | 391 | 60 | 17.2 ms |
| 1 | 844 × 390 sentuh | auto | 1411x652 | 911 ms | 390 | 60 | 17 ms |
| 5 | 844 × 390 sentuh | auto | 1411x652 | 1893 ms | 391 | 60 | 17.1 ms |

Nilai FPS dihitung dari selang requestAnimationFrame selama sekitar 6,5 detik di area awal setiap misi, dengan gerak kamera, lompat, pemindai dan pulsa. Waktu muat dihitung sejak klik pemilihan misi hingga overlay cutscene muncul di localhost. Angka ini memuat biaya awal renderer, jaringan lokal, cache dan kompilasi. Resolusi adaptif aktif. Kolom P95 menunjukkan waktu batas yang mencakup 95% interval.

Ini sampel singkat, bukan pengukuran seluruh rute atau hitungan frame GPU yang ditampilkan monitor. Viewport sentuh memakai emulasi DPR 2 di PC yang sama. Belum ada pengujian ponsel fisik, GPU diskret kelas menengah, konsumsi daya, throttling jangka panjang, Firefox atau Safari iOS. Data mentah dan konfigurasi tersedia di [performance.json](../output/playwright/performance.json).

Jalankan ulang dengan `npm run qa:performance` setelah menyelesaikan tes kampanye dan menyalakan preview produksi di port 4274.
