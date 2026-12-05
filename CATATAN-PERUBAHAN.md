# Catatan perubahan dashboard (siap presentasi)

## Cara pasang
1. Ganti folder `src/` proyek Anda dengan folder `src/` di sini.
2. Salin `.env.example` menjadi `.env.local`, isi `SHEET_CSV_URL`.
   (`NEXT_PUBLIC_SHEET_CSV_URL` tidak lagi dipakai.)
3. Jalankan `npm run build`. Kode ini sudah di-type-check dengan stub, tetapi belum pernah dibangun
   dengan paket aslinya, jadi build pertama adalah ujian sebenarnya.
4. Paket `react-leaflet`, `leaflet.heat`, `lucide-react`, dan `tailwindcss` tidak lagi diimpor
   dari `src/`. Boleh dihapus dari `package.json` bila tidak dipakai di tempat lain.

## Bug yang diperbaiki
- Tanggal kejadian: filter dan KPI bulanan selama ini memakai tanggal pengisian formulir (Timestamp),
  bukan Tanggal Kejadian. Penyebab: `pickCol` mencoba kecocokan persis untuk semua kandidat lebih dulu.
- Kerugian "250jt" terbaca Rp 250 (kini Rp 250 juta). Total contoh: "Rp 1M" -> "Rp 1,3 Miliar".
  Mengenali "nihil", "tidak ada", "-", angka berformat Indonesia ("1.500 juta", "5.000.000,-").
- Kolom Air/APAR, Unsur Eksternal, waktu berangkat dan awal pemadaman tidak pernah terbaca
  (nama kolom tidak cocok dengan header formulir).
- Build gagal: kartu detail memakai `incident.wilayah` yang tidak ada (kini `wilayahRingkas`).
- Mode gelap peta tidak berfungsi (kelas CSS `map-tiles-dark` tidak pernah didefinisikan).
- Peta melompat/zoom-out setiap kali detail ditutup; marker dibangun ulang tiap render.
- Penyebab "membakar sampah dekat pipa gas" salah masuk Kebocoran Gas; "rumah kosong" salah masuk
  Lahan; pola `rs`/`bus` terlalu longgar (cadangan bila Penyebab_Rapih/Objek_Rapih kosong).
- Tombol refresh berhenti memutar sebelum data selesai dimuat.
- Tema berkedip saat dimuat; role ARIA yang salah pada daftar; tidak ada fokus keyboard yang terlihat.
- Kegagalan memuat data kini tampil sebagai banner merah, bukan "0 kejadian".

## Fitur baru
- Tombol **Mode Presentasi** (Esc untuk keluar): tulisan dan marker lebih besar, panel lebih lebar.
- 6 KPI: Total Kejadian, Taksiran Kerugian, Median Waktu ke TKP, Kecamatan/Bulan/Penyebab terbanyak.
  Teks KPI tidak lagi terpotong.
- Kartu detail: Waktu ke TKP, Durasi (dihitung dari padam->selesai bila kosong), Taksiran Kerugian.
- Tanggal "5 Januari 2026" dan jam "00.05 WIB" (sebelumnya "2026-01-05" dan "0:05:00").
- Legenda dan skala peta; tooltip saat kursor di atas titik.
- Subjudul memuat "Data per <waktu>" dan jumlah titik di luar area layanan.
- Titik di luar area layanan (salah ketik/tertukar) tidak digambar dan tidak merusak zoom.

## Keputusan yang bisa Anda ubah (`src/lib/config.ts`)
- `showPersonnelNames` = false: nama Danton/Wadanton disembunyikan. Ubah ke true bila boleh tampil.
- `serviceArea`: kotak batas area layanan.
- Tema bawaan kini **terang** (lebih terbaca di proyektor); pilihan pengguna tetap diingat.

## Definisi angka (siapkan bila ditanya)
- **Waktu ke TKP** = Waktu menuju TKP -> Waktu tiba. Hanya dihitung bila keduanya terisi dan hasilnya
  antara 1 dan 120 menit. Ini bukan waktu sejak laporan diterima.
- **Taksiran kerugian** = penjumlahan teks isian petugas; kejadian tanpa nilai dihitung 0.

## Belum dikerjakan (ada di Apps Script / formulir)
- Kolom "Petugas pelaksana" (nama lengkap petugas) masih ikut terekspor ke tab Data.
- Cek format koordinat di tab Data bila locale spreadsheet Indonesia.
- Dropdown untuk penyebab/objek dan isian angka untuk kerugian/personel di formulir.
