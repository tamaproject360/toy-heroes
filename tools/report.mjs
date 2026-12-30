import { readFile, writeFile } from 'node:fs/promises'
const json = async (name) => JSON.parse(await readFile('output/playwright/' + name + '.json', 'utf8'))
const perf = await json('performance')
const replay = await json('playthrough')
if (!replay.success || replay.errors.length) throw Error('Campaign test has not passed')
const header = `# Performa Toy Heroes

Sampel lokal memakai build produksi melalui Vite Preview, Chromium ${perf.browser} headless, Windows, ${perf.cpu}. WebGL melaporkan ${perf.gpu}. Skrip membuka konteks baru untuk setiap sampel dari data penyimpanan yang diperoleh setelah kampanye selesai. Pengukuran dimulai setelah cutscene dilewati dan masa pemanasan 2,65 detik.

| Misi | Viewport | Grafis | Buffer akhir | Waktu muat | Sampel | FPS | P95 per bingkai |
| --- | --- | --- | --- | --- | --- | --- | --- |
${perf.rows.map((r) => '| ' + r.id + ' | ' + r.width + ' × ' + r.height + (r.touch ? ' sentuh' : '') + ' | ' + r.quality + ' | ' + r.final + ' | ' + r.loadMs + ' ms | ' + r.frames + ' | ' + r.fps + ' | ' + r.p95Ms + ' ms |').join('\n')}

Nilai FPS dihitung dari selang requestAnimationFrame selama sekitar 6,5 detik di area awal setiap misi, dengan gerak kamera, lompat, pemindai dan pulsa. Waktu muat dihitung sejak klik pemilihan misi hingga overlay cutscene muncul di localhost. Angka ini memuat biaya awal renderer, jaringan lokal, cache dan kompilasi. Resolusi adaptif aktif. Kolom P95 menunjukkan waktu batas yang mencakup 95% interval.

Ini sampel singkat, bukan pengukuran seluruh rute atau hitungan frame GPU yang ditampilkan monitor. Viewport sentuh memakai emulasi DPR 2 di PC yang sama. Belum ada pengujian ponsel fisik, GPU diskret kelas menengah, konsumsi daya, throttling jangka panjang, Firefox atau Safari iOS. Data mentah dan konfigurasi tersedia di [performance.json](../output/playwright/performance.json).

Jalankan ulang dengan \`npm run qa:performance\` setelah menyelesaikan tes kampanye dan menyalakan preview produksi di port 4274.
`
await writeFile('docs/performance.md', header)
const gallery = [
  ['main-menu', 'Menu utama'],
  ['alino-close', 'Alino dan Piko'],
  ['stage-1', '01 · Kamar Antie'],
  ['checkpoint', 'Checkpoint rak buku'],
  ['stage-2', '02 · Ruang Keluarga'],
  ['combat-2', 'Kumbang penjaga'],
  ['stage-3', '03 · Ruang Makan'],
  ['magnet', 'Magnet aktif'],
  ['plate', 'Pelat terkunci'],
  ['stage-4', '04 · Dapur'],
  ['switches', 'Sakelar pemanggang'],
  ['combat-4', 'Penjaga dapur'],
  ['intro-5', 'Rumah dua lantai'],
  ['stage-5', '05 · Halaman Belakang'],
  ['treehouse', 'Rumah pohon'],
  ['combat-5', 'Duel dengan Ravel'],
  ['rescue', 'Antie bebas'],
  ['ending', 'Akhir petualangan'],
  ['all-unlocked', 'Pemilihan ulang'],
  ['game-over', 'Kehabisan energi'],
  ['controls/mobile-menu', 'Menu lanskap'],
  ['controls/mobile-hud', 'Kontrol sentuh'],
  ['controls/mobile-orbit', 'Orbit kamera'],
  ['controls/gamepad-hud', 'Gamepad simulasi'],
]
const src = '../output/playwright/'
const html = `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Toy Heroes · Laporan pengujian</title>
<style>
@font-face{font-family:n;src:url(../public/fonts/nunito-latin-900-normal.woff2)}
*{box-sizing:border-box}body{margin:auto;padding:4vw 5vw;font:16px/1.45 n,system-ui;max-width:1560px;background:#081a37;color:#eaf6ff}header{display:flex;align-items:center;gap:4vw}
header img{width:22%;max-width:285px}h1{font-size:clamp(1.4em,4vw,3.3em);line-height:1;margin:.35em 0}b{color:#ffda63}p{max-width:75ch}a{color:#72e9ff}h2{margin-top:2em;color:#ffda63}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(430px,100%),1fr));gap:2em 1.5em}figure{margin:0}figure a{display:block;aspect-ratio:16/9}figure img{width:100%;height:100%;object-fit:contain;border-radius:.8em;background:#06132c}figcaption{margin-top:.5em}
table{width:100%;text-align:left;border-collapse:collapse}tr{border-bottom:1px solid #385071}td,th{padding:.7em .5em}th{color:#77edff}div.scroll{overflow:auto}
</style>
<header><img src="../public/logo.webp" alt="Toy Heroes"><div><b>PLAYWRIGHT · CHROMIUM ${perf.browser}</b><h1>Lima misi selesai</h1><p>Alino mencapai ending, membuka kelima misi dan kembali ke kamar Antie. Pengujian menggunakan kontrol permainan. Tidak ada galat halaman, konsol, atau HTTP yang tercatat pada rute ini.</p><a href="${src}playthrough.json">Jurnal kampanye</a> · <a href="${src}independent-run.json">Uji independen</a></div></header>
<h2>Performa lokal</h2>
<div class="scroll"><table><tr><th>Misi</th><th>Viewport</th><th>Grafis</th><th>Buffer</th><th>FPS</th><th>P95</th></tr>${perf.rows.map((r) => '<tr><td>' + r.id + '</td><td>' + r.width + ' × ' + r.height + (r.touch ? ' · emulasi' : '') + '</td><td>' + r.quality + '</td><td>' + r.final + '</td><td>' + r.fps + '</td><td>' + r.p95Ms + ' ms</td></tr>').join('')}</table></div>
<p>${perf.cpu}. Tiap sampel mencakup sekitar 6,5 detik di awal misi. Viewport sentuh berjalan di GPU PC. Performa ponsel fisik belum diukur. <a href="${src}performance.json">Data mentah</a></p>
<h2>Tangkapan layar</h2><section>${gallery.map(([file, title]) => '<figure><a href="' + src + file + '.png"><img loading="lazy" alt="' + title + '" src="' + src + file + '.png"></a><figcaption>' + title + '</figcaption></figure>').join('')}</section>
</html>`
await writeFile('docs/report.html', html)
