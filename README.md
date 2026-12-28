# TERAKALA — V8 web release

Purwarupa simulasi TERAKALA untuk IYIEC 2027. Model deterministik berbasis browser; semua angka merupakan simulasi/skenario hipotetis, belum divalidasi dengan pengukuran lapangan.

## Menjalankan secara lokal

Buka `public/index.html` pada browser. Tidak perlu npm, database, API key atau backend. Untuk menguji melalui HTTP: `python -m http.server 8080 --directory public` lalu buka http://localhost:8080.

## Deploy ke Vercel melalui GitHub

1. Buat repository GitHub baru, misalnya `terakala`.
2. Ekstrak ZIP ini. Unggah isi folder hasil ekstraksi (folder **public**, **vercel.json**, **README.md**) ke root repository, bukan ZIP itu sendiri.
3. Di Vercel pilih Add New > Project, pilih repository terakala, lalu Import. Gunakan Framework Preset **Other**, Root Directory root repo, dan Output Directory **public** (sudah dinyatakan dalam vercel.json). Biarkan Build Command kosong/tidak perlu.
4. Deploy. Buka URL HTTPS yang diberikan Vercel, periksa simulator dan coba unduh ketiga paket reproduksi. Gunakan URL final tersebut untuk QR code.

## Referensi pembanding

Skenario default (adaptif): air keluar 2,583 kg tanpa pembatas dan 1,719 kg dengan pembatas gradien. Batas gradien 0,04 menghasilkan 1,199 kg dengan pembatas. Uji ulang dari paket V8 dengan Node.js 18+: `node run.js`, `node --test test.js`. Perhitungan numerik berasal dari dispatch_v7.js dan dryer.js yang disematkan tanpa perubahan ke index.html.

Folder public/reproduksi berisi paket asli V6–V8 yang akan dapat diunduh pengunjung setelah deploy. Tidak ada dokumen naskah, data siswa, rahasia, atau kredensial pada web. Ilustrasi merupakan rancangan konseptual, bukan foto perangkat.
