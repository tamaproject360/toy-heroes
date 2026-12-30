# Dunia Toy Heroes

## Asal aset

Model rumah Pascal dari pengguna ada di `C:/Users/harri/Downloads/rumah/model_2026-12-30.glb`. Lima modul di `public/world/room1.glb` hingga `room5.glb` berisi seleksi geometri model tersebut. Pengguna perlu memiliki hak distribusi atas model sumber. Arsip tidak menyertakan lisensi terpisah untuk model Pascal.

Tekstur lantai berasal dari [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer) milik Poly Haven, berlisensi CC0. Berkas lokal `D:/APP-WEB/my3d-library/master-3d-assets/materials/walnut/` memasok peta warna dan normal. Skrip mengubah ukuran dan kecerahan serta menghasilkan versi JPEG. Berkas KTX2 memakai Basis Universal ETC1S untuk warna dan UASTC untuk normal, lengkap dengan mipmap. Transcoder dari distribusi Three.js ada di `public/world/basis/` dengan lisensi Apache 2.0.

## Produksi ulang

Jalankan dari direktori proyek setelah memasang dependensi. Salinan model di `art/references/house.glb` dan kedua tekstur walnut di `art/references/` adalah sumber bawaan. Variabel lingkungan HOUSE_PATH dan WALNUT_PATH dapat mengganti lokasi tersebut. Gunakan pemisah direktori di akhir WALNUT_PATH.

```sh
node art/world/extract.mjs --stats
node art/world/extract.mjs
node art/world/wood.mjs
basisu -file public/world/floor.jpg -mipmap -ktx2 -q 200 -y_flip -output_file public/world/floor.ktx2
basisu -file public/world/normal.jpg -normal_map -mipmap -ktx2 -uastc -y_flip -output_file public/world/normal.ktx2
```

Kompresi dilakukan memakai Basis Universal versi 1.16.3. Setelah server Vite berjalan di port 4273, `node art/world/review.mjs` membuat pratinjau pencahayaan terpisah di Chromium melalui Playwright. Gunakan hasil QA dari gim untuk menilai tampilan akhir karena pratinjau ini hanya memuat lingkungan.

## Tata ruang dan batasan

Setiap satuan gim mewakili sekitar 22 cm. Beberapa perabot diperlebar atau dipendekkan untuk rute lompatan. Kamar memakai tema astronomi Orbit Lab Bedroom, ranjang tingkat, roket, robot kaleng, lemari, dan rak bertangga. Ruang keluarga memakai sofa Apricot, meja Pebble, set kereta dan rak perpustakaan. Ruang makan memuat meja kayu ek, kursi dan bufet sage. Dapur memuat kulkas, kabinet, peralatan Coral dan meja tengah. Taman memuat rumah dua lantai, teras, ayunan, bak pasir, rumah pohon Acorn, dan bunga dari model sumber.

Tata letak disesuaikan per misi. Ruangan dimuat terpisah dengan perpindahan antarbab. Bangunan luar adalah latar panggung taman. Geometri furnitur digabung per benda dan diberi pencahayaan langit serta oklusi per verteks menggunakan sampel voxel. Warna beberapa bahan disederhanakan. Meshopt dan glTF Transform memampatkan berkas. Dinding, bingkai jendela, lantai, balok mainan, pagar dan tanaman tambahan dibentuk di `src/world.ts`. Kanopi pohon memakai LOD, rumput dan dedaunan memakai InstancedMesh dengan animasi angin. Geometri statis tambahan digabung per material. Kolisi memakai proksi sederhana sehingga bagian dekoratif kecil dan rongga dalam perabot tidak selalu dapat dilalui secara presisi.

