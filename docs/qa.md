# Pengujian kampanye dengan Playwright

## Hasil pemeriksaan independen

**Lulus** pada Chromium 161.0.8219.4, viewport 1280 × 720. Dalam satu sesi bersih, kelima misi selesai, Antie bebas, semua pilihan misi terbuka, dan misi pertama dapat dipilih ulang. Jurnal [independent-run.json](../output/playwright/independent-run.json) mencatat 101,67 detik hingga pemeriksaan terakhir. Tidak ada galat konsol, pengecualian halaman, atau respons HTTP dengan status 400 ke atas yang tercatat.

Alino berhenti pada koordinat Z 13,29 ketika menabrak pintu. Saat halaman dimuat ulang, Alino kembali ke koordinat checkpoint (-0,50, 2,20, -1,50) dengan dua sel energi. Setelah kalah di misi kedua, percobaan ulang mengembalikan kelima nyawa. Suatu percobaan awal meminta skrip mengejar penjaga kedua sebelum melintasi sofa. Setelah urutan input diperbaiki, kampanye dapat dituntaskan tanpa mengubah logika permainan.

Saya memeriksa tangkapan layar di kelima lokasi, termasuk pembukaan, penggunaan magnet, pertempuran, dan penyelamatan. Helm transparan, wajah kuning, mata, ransel dan kostum putih Alino terlihat sesuai ciri utama referensi. Saya melaporkan dua masalah komposisi ke pengembang. Dalam pembukaan kamar, koleksi bintang terlihat tepat di atas helm. Sudut awal halaman belakang terlalu dekat dengan dinding rumah untuk memperlihatkan kedua lantai. Kondisi tersebut tidak menghentikan permainan.

## Regresi setelah perbaikan

Hasil akhir [playthrough.json](../output/playwright/playthrough.json) mencatat satu sesi bersih kedua sepanjang 96,12 detik. Seluruh misi, ending, dan pemilihan ulang lulus. Kamera pembuka halaman kini memperlihatkan kedua lantai rumah. Koleksi di belakang helm disembunyikan saat pengambilan gambar dekat di kamar. Kamera misi kedua hingga keempat memperkenalkan kumbang, kubus magnet dan pemanggang. Pengujian sentuh ulang memeriksa petunjuk awal yang dipersingkat dan jarak penanda dari tepi layar.

Waktu di atas mencerminkan pengujian otomatis yang mengetahui rute dan melewati sebagian dialog. Pemain bebas menjelajahi ruangan tanpa batas waktu.

## Cara menjalankan

1. Jalankan `npm ci` dan `npx playwright install chromium`.
2. Di terminal pertama gunakan `npm run dev -- --host 127.0.0.1`.
3. Di terminal kedua jalankan `node qa/playthrough.mjs` dari direktori proyek. Pengujian membutuhkan Vite dalam mode pengembangan di `http://127.0.0.1:4273/`. Variabel `TOY_URL` bisa mengarahkan skrip ke port pengembangan lain.

Skrip menggunakan Playwright dengan Chromium tanpa jendela pada viewport 1280 × 720. Masing-masing pengujian lengkap memakai konteks browser baru. Tombol menu diklik, lalu tombol keyboard ditekan lewat Playwright. Sensor yang dipakai oleh skrip adalah salinan status yang disediakan pengembang pada `window.__toy`. Fitur ini hanya ada pada mode pengembangan. Skrip membaca posisi, waktu, dan status koleksi untuk menentukan kapan menekan serta melepas tombol. Semua perpindahan pemain berasal dari kontrol permainan biasa. Skrip tidak mengubah data pemain, jam, atau tingkat kesulitan. Cutscene pembuka tiap misi dilewati melalui tombol tersedia sesudah tangkapan layar. Cutscene penyelamatan diputar hingga selesai.

Setiap eksekusi penuh menulis hasil terbaru ke [playthrough.json](../output/playwright/playthrough.json). Berkas mencakup versi browser, status tiap langkah, masukan keyboard, dan kesalahan halaman atau respons HTTP. Tangkapan layar ada di [output/playwright](../output/playwright/). Skrip menyimpan status browser setelah menyelesaikan tiap ruangan. Jika perlu mengisolasi regresi, atur `FROM` ke nomor misi berikutnya sesudah pengujian mencapai dan membuka misi tersebut. Pengulangan parsial memiliki berkas hasil terpisah.

## Cakupan

| Bagian | Pemeriksaan langsung |
| --- | --- |
| Menu | Pada profil baru hanya kamar Antie yang terbuka. Jeda membekukan waktu permainan. |
| Kamar Antie | Berlari ke pintu tertutup sampai kolisi menghentikan pemain. Menghindar, memanjat buku, melompat ganda ke rak, memuat ulang halaman, melanjutkan dari checkpoint kedua dengan dua sel, menyalakan jetpack dan memindai pintu. |
| Ruang Keluarga | Menunggu musuh sampai nyawa habis. Memilih coba lagi dan memeriksa nyawa kembali penuh. Melintasi meja dan sofa, menonaktifkan dua penjaga, mencari jalur keluar. |
| Ruang Makan | Naik kursi lalu meja, melawan penjaga, turun ke lantai, menahan E untuk memindahkan kubus ke pelat. |
| Dapur | Melewati permukaan bertingkat, memicu kedua sakelar dengan pulsa, menghadapi penjaga dapur dan menyeberangi es. |
| Halaman Belakang | Mencapai rumah pohon, mengalahkan penjaga dan Ravel, mendekati Antie dan menunggu dialog terakhir. |
| Setelah penyelamatan | Kembali ke menu, memeriksa lima misi terbuka, memilih ulang kamar pertama. |

## Batas pemeriksaan

Ini pengujian rute utama dengan kontrol keyboard pada browser desktop dan peninjauan gambar terpilih. Hasil dapat berubah mengikuti beban GPU dan waktu tiap bingkai. Rute tidak menguji setiap sudut ruangan, semua kemungkinan urutan misi, atau seluruh tingkat kualitas. Angka waktu pada jurnal adalah durasi pengujian dan waktu simulasi, bukan tolok ukur FPS. Pengujian ini tidak mengukur kinerja ponsel fisik.

