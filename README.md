# TERAKALA — Laboratorium termal V9.0

Purwarupa komputasi IYIEC 2027 oleh Farid Nadir Amrulloh dan Muhamad Daffa Amrulloh.

## Pembaruan antarmuka V9.0

- **Design system terpadu:** Lima file CSS lama (`style.css`, `interface-v82.css`, `experience-v83.css`, `identity-v84.css`, `studio.css`) dirapikan menjadi satu stylesheet bersih di `public/assets/identity-v84.css`, dan aset tak terpakai (`keramik-context.webp`) dihapus.
- **Ikon SVG & navigasi modern:** Navigasi desktop (frosted sticky header) dan tab bar bawah HP memakai ikon SVG konsisten tanpa overflow hingga lebar 320 px.
- **Pratinjau visual RH di Beranda:** Tiga kartu perbandingan interaktif (`55%`, `75%`, `90%`) langsung menampilkan grafik batang tanpa/dengan pembatas.
- **Simulator real-time:** Slider terpadu untuk 8 parameter utama langsung menghitung ulang secara otomatis; input angka tetap mendukung mode edit batch dengan tombol **Hitung simulasi** atau opsi **Hitung otomatis**.
- **Badge delta langsung & skenario tersimpan:** Empat kartu KPI atas langsung menampilkan selisih terhadap acuan/pembanding. Bagian **Selisih** mendukung bookmark hingga 8 skenario lokal di `localStorage`.
- **Tooltip grafik interaktif:** Grafik **Jejak pengeringan** dan grafik **Demo juri** menampilkan crosshair serta tooltip nilai tepat mengikuti kursor.
- **Diagram energi SVG beranimasi:** Halaman **Rancangan** menampilkan skema vektor interaktif dengan animasi aliran panas aktif dan tingkat pengisian kartrid keramik mengikuti nilai `storedKWh`.
- **Perbaikan tes lintas OS:** `tests/studio.test.cjs` menormalisasi pemisah path agar `node --test tests/*.test.cjs` lulus **27/27** di Windows maupun Linux.

Mesin ilmiah asli (`dispatch-v7.js`, `dryer-v8.js`, `lab.js`, `scenario-link.js`) serta paket reproduksi V6–V8 tidak diubah.

## Menjalankan demo

Ekstrak seluruh ZIP. Buka `public/index.html` di peramban untuk mencoba simulasi lokal. Untuk menguji navigasi dan tautan lewat HTTP, jalankan perintah ini dari direktori hasil ekstraksi.

```sh
python3 -m http.server 8000 --directory public
```

Buka http://localhost:8000/. Situs ini statis. Semua kode, font, gambar, dan paket penelitian tersedia di direktori `public`. Tidak ada API key, proses build, atau backend yang perlu disiapkan.

## Cara mencoba pembanding

1. Pilih RH 90% di beranda. Hasil dengan pembatas adalah 1,648 kg air keluar. Memilih RH di beranda tidak mengubah hitungan aktif di laboratorium.
2. Tekan **Buka simulasi**, lalu pilih **Selisih** dan **Jadikan pembanding**.
3. Tekan **Ubah parameter**, pilih **Udara lebih kering** (RH 55%). Pemilihan prasetel langsung menghitung ulang. Saat mengedit angka secara manual, tekan **Hitung simulasi**.
4. Buka **Selisih**. Pada skenario ini, kolom Awal menunjukkan 1,648 kg dan kolom Aktif 1,736 kg. Selisihnya +0,088 kg. Perhitungan memakai presisi penuh sebelum pembulatan.
5. **Pakai acuan awal** memulihkan pembanding penelitian. Nilai skenario aktif tetap sama.

Hasil yang ditandai hanya tersimpan di memori tab sampai halaman dimuat ulang. **Bagikan skenario** menyertakan sembilan parameter hasil aktif dalam URL. Parameter yang belum dihitung dan hasil pembanding tidak ikut dibagikan. Tautan lokal hanya berfungsi di lingkungan lokal. Gunakan tautan dari domain yang sudah di-deploy untuk berbagi dengan orang lain.

## Publikasi melalui GitHub dan Vercel

1. Pastikan direktori akar repositori memuat `public/`, `tests/`, `vercel.json`, dan `README.md`. Unggah isi hasil ekstraksi, tanpa folder pembungkus. Pertahankan file proyek lain yang masih diperlukan.
2. Commit perubahan ke branch yang terhubung dengan proyek [trakala.vercel.app](https://trakala.vercel.app/). Pada konfigurasi Vercel, gunakan framework **Other**, direktori akar repositori, output **public**, dan kosongkan perintah build.
3. Sesudah deployment selesai, buka alamat di atas. Periksa keterangan versi V8.5 di bagian bawah halaman serta tombol RH 55%, 75%, dan 90%. Coba **Demo juri**, bagikan sebuah skenario, dan buka tautannya di tab baru.

ZIP ini merupakan rilis lokal. Pembuatan arsip tidak mengubah repositori atau deployment publik.

## Perubahan antarmuka

- Tampilan beranda menampilkan tungku dan gerabah dengan warna terakota, biru arang, dan krem. Foto `tungku.webp` merupakan ilustrasi AI. Diagram rancangan asli tetap dipakai untuk uraian teknis.
- Pilihan kelembapan menampilkan empat hasil simulasi selama 48 jam. Grafik dan kartu memakai terakota untuk air keluar tanpa pembatas, hijau kebiruan untuk mode dengan pembatas, dan biru untuk panas tersalur.
- Pada bagian **Selisih**, nilai yang berubah ditampilkan lebih dahulu. **Rincian kedua skenario** memuat seluruh parameter. Pemberitahuan muncul jika pengguna mengubah input tanpa menghitung ulang.
- **Demo juri** tetap memiliki tiga tahap yang terpisah dari hasil simulator. Perbandingan lima strategi, sensitivitas, alur daya per jam, tabel, ekspor CSV, dan tautan lama `#simulator` tetap tersedia.
- Huruf Manrope dan Fraunces dilayani dari `public/assets/fonts/`. Versi WOFF memuat subset karakter. Hak cipta dan lisensi SIL OFL 1.1 disertakan dalam folder tersebut.

| Peran | Warna |
| --- | --- |
| Teks utama dan navigasi | #172D38 |
| Tombol utama dan seri tanpa pembatas | #B64828 |
| Seri dengan pembatas gradien | #116B65 |
| Panas tersalur | #315E89 |
| Latar halaman | #FAF8F4 |

## Pengujian

Jalankan pengujian kode dari akar proyek dengan Node.js 18 atau lebih baru.

```sh
node --test tests/*.test.cjs
```

Untuk pengujian antarmuka di Linux, gunakan salinan sementara agar halaman pengujian tetap di luar produksi.

```sh
preview_dir=$(mktemp -d)
cp -R public/. "$preview_dir/"
cp tests/qa-responsive.html "$preview_dir/"
python3 -m http.server 8001 --directory "$preview_dir"
```

Buka http://localhost:8001/qa-responsive.html dan tekan **Run all**. Biarkan tab terbuka sampai muncul **Finished all checks**. Periksa baris bertanda FAIL serta jumlah pemeriksaan responsif.

- Tes Node.js memeriksa keluaran referensi, batas masukan, neraca model, tautan, data CSV, warna terpilih, integritas aset, dan kesetaraan hasil beranda dengan simulator.
- Uji responsif memeriksa lebar halaman serta navigasi dan pemuatan gambar pada 320, 390, 768, 1024, 1280 dan 1440 piksel. Terdapat enam halaman utama dan tiga tahap demo untuk setiap lebar.
- Pemeriksaan interaksi mencakup tombol RH, pemilihan pembanding, perubahan parameter, reset, berbagi, pemutaran jejak, perbandingan, sensitivitas, warna, dan fokus judul.
- Ukuran HP diuji melalui iframe Chrome di desktop. Perangkat fisik, Safari/iOS, dan penyimpanan file unduhan di tiap sistem operasi belum diuji. Pemeriksaan warna terpilih tidak menjamin kepatuhan WCAG penuh.

## Batas ilmiah

Skenario acuan adaptif dengan RH 75% dan batas gradien 0,06 kg/kg menghasilkan panas tersalur 3,130 kWh, air keluar tanpa pembatas 2,583 kg, serta air keluar dengan pembatas 1,719 kg. Capaian dengan pembatas sekitar 43% dari target simulasi 4 kg.

Hasil ini berasal dari model hipotetis. Belum ada kalibrasi lapangan di Plered. Batas gradien adalah asumsi model. Purwarupa tidak memprediksi retak, penghematan aktual, ataupun durasi pengeringan di lapangan. Angka 1.332 simulasi dan 44 tes penelitian merujuk pada paket riset sebelumnya. Pengujian antarmuka dihitung terpisah.

## Berkas penting

| Lokasi | Isi |
| --- | --- |
| `public/index.html` | Halaman utama dan isi seluruh tampilan |
| `public/assets/identity-v84.css`, `public/assets/studio.css` | Warna, tipografi, tata letak, dan tampilan HP |
| `public/assets/app.js`, `public/assets/experience-v83.js` | Kontrol model, pratinjau RH, pembanding, dan demo |
| `public/assets/navigation-v84.js`, `public/assets/scenario-link.js` | Navigasi hasil dan tautan skenario |
| `public/assets/dispatch-v7.js`, `public/assets/dryer-v8.js`, `public/assets/lab.js` | Mesin model asli dan penghubungnya |
| `public/reproduksi/` | Paket ZIP penelitian V6, V7, V8 |
| `tests/` | Tes regresi dan halaman QA |
| `vercel.json` | Konfigurasi publikasi |
