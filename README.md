# 🔥 Peta Kejadian Kebakaran Kota Cirebon — DPKP

Dashboard pemetaan dan analisis kejadian kebakaran berbasis web untuk **Dinas Pemadam Kebakaran dan Penyelamatan (DPKP) Kota Cirebon**. Aplikasi ini memvisualisasikan sebaran titik kejadian kebakaran secara interaktif lengkap dengan batas administratif kecamatan/kelurahan, statistik respons operasional, dan klasifikasi otomatis berbasis AI.

## ✨ Fitur Utama

- **Peta Interaktif & Pengelompokan Wilayah Bertingkat**
  - Visualisasi titik kejadian menggunakan **Leaflet.js** dan peta dasar **OpenStreetMap (OSM)**.
  - Mode pengelompokan titik fleksibel (`Auto`, `Kota/Kab`, `Kecamatan`, `Kel/Desa`, `Titik kejadian`) dengan *drill-down* otomatis saat diklik serta toggle pewarnaan choropleth `Warna` ON/OFF.
  - Poligon batas administratif **Kota Cirebon** beserta **5 kecamatan** (*Harjamukti, Kejaksan, Kesambi, Lemahwungkuk, Pekalipan*) dan kelurahan yang dapat diklik untuk memfilter data.
- **Filter Multi-Dimensi & Ringkasan Statistik (KPI)**
  - Filter berdasarkan Tahun, Bulan, Provinsi, Kabupaten/Kota, Kecamatan, Kelurahan/Desa, Dugaan Penyebab, Objek Terbakar, dan Status Kerugian.
  - Kalkulasi otomatis total kejadian, estimasi total kerugian, korban (meninggal/luka/selamat), median & rata-rata waktu tempuh ke TKP, kecamatan/kelurahan terbanyak, bulan puncak, dan penyebab dominan — lengkap dengan modal rincian interaktif.
- **Detail Operasional Insiden**
  - Panel detail (*floating drawer* di desktop & *bottom sheet* di mobile) yang memuat waktu kejadian, kategori penyebab & objek, alamat lengkap, wilayah administratif, waktu ke TKP, durasi pemadaman, total waktu di lokasi, luas terbakar, armada/unit, peleton, jumlah personel, korban, unsur eksternal, *timeline* respons, hingga tautan langsung ke Google Maps.
- **Mode Terang/Gelap & Dwi-Bahasa (`ID / EN`)**
  - Dukungan mode terang/gelap dan pergantian bahasa **Indonesia / Inggris** tanpa kedipan saat muat ulang (*pre-paint script* di `layout.tsx`).
- **Mode Embed (`?embed=1`)**
  - Bisa disematkan ke situs lain lewat `<iframe>` dengan menambahkan parameter `?embed=1` untuk tampilan header ringkas + tombol `Buka penuh ↗`. Kode iframe siap salin tersedia di modal Info (`i`).
- **Otomasi Data & Revalidasi On-Demand**
  - Terintegrasi dengan **Google Forms → Google Sheets → Google Apps Script** (penyaringan kolom PII, ekstraksi koordinat tautan Google Maps/Plus Code, normalisasi wilayah/penyebab/objek/kerugian lewat **Google Gemini API**).
  - Endpoint `POST /api/revalidate` agar tombol **Muat Ulang** maupun trigger Apps Script dapat langsung menyegarkan cache data tanpa menunggu interval 60 detik.

## 🛠️ Teknologi yang Digunakan

- **Framework & Bahasa:** Next.js (App Router), React, TypeScript
- **Peta & Geospasial:** Leaflet.js, OpenStreetMap, GeoJSON Overpass / Nominatim
- **Styling:** Custom CSS Modular (`src/styles/`) dengan CSS Variables untuk Light/Dark Mode
- **Backend & Otomasi:** Google Sheets, Google Apps Script, Next.js Route Handler (`/api/revalidate`)
- **AI Enrichment:** Google Gemini API (`gemini-3.5-flash-lite`)
- **Hosting & CI/CD:** Vercel (terhubung langsung dengan GitHub)

## ⚙️ Environment Variables

Tambahkan di `.env.local` (lokal) dan di dashboard hosting (Vercel):

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `SHEET_CSV_URL` | Ya | URL publik CSV Google Sheets (tab `Data`) yang dipakai server-side di `src/app/page.tsx`. |
| `REVALIDATE_SECRET` | Opsional | Token rahasia untuk memicu `POST /api/revalidate` dari luar (mis. Google Apps Script via header `x-revalidate-secret` atau `Authorization: Bearer <token>`). |

## Changelog

### Pembaruan Terbaru
- **Revalidate On-Demand (`POST /api/revalidate`)**: Menambahkan endpoint revalidasi cache bertag `incidents` (mendukung same-origin untuk tombol `Muat Ulang` dan `REVALIDATE_SECRET` untuk trigger Google Apps Script).
- **Mode Embed (`?embed=1`) & Tutorial**: Header ringkas dengan tautan `Buka penuh ↗` saat dibuka dalam iframe, plus panduan dan tombol salin kode iframe di modal Info (`i`).
- **Dukungan Bahasa `ID / EN` Lengkap**: Terjemahan Inggris menyeluruh pada panel filter, kartu & modal KPI, `StatsSummary`, modal Info (`i`), dan skrip *pre-paint* `damkar-lang` di `layout.tsx`.
- **Perbaikan Stacking Context Modal KPI**: Modal rincian KPI dirender langsung ke `document.body` via `createPortal` agar tidak tertutup kontrol atau legenda peta.
- **Pembersihan Dependensi & Aset**: Menghapus aset SVG bawaan yang tidak terpakai dan paket yang tidak digunakan.

### Fitur Sebelumnya
- **Mode Pengelompokan Wilayah Peta (`Auto`, `Kota/Kab`, `Kecamatan`, `Kel/Desa`, `Titik`)**:
  - Mode `Auto` sadar filter aktif dan mode manual mengunci level tampilan pada tingkat zoom mana pun.
  - Tombol hapus cepat filter wilayah aktif di atas peta.
- **Visualisasi Gradasi Warna Choropleth (Terbanyak → Paling Sedikit)**:
  - Skala warna otomatis pada poligon batas Kecamatan, poligon Kel/Desa, badge angka pill cluster, dan legenda peta.

### Perbaikan Bug Sebelumnya
- **Kelurahan Kasepuhan**: Memperbaiki parser Overpass OSM, normalisasi alias `Kesepuhan → Kasepuhan`, menyamakan label `Kab. Cirebon`, dan memperbarui kunci cache batas wilayah ke `v5`.
- **Pin Bertumpuk di Koordinat Identik**: Menyebarkan posisi pin dalam radius ~15m saat mode titik aktif agar seluruh kejadian di lokasi sama dapat diklik satu per satu.
- **Normalisasi Kerugian Kosong**: Nilai strip (`"-"`) dinormalisasi menjadi `"Nihil / Tidak Tercatat"`.
- **Kepatuhan React 19 ESLint**: Menghilangkan error `react-hooks/set-state-in-effect` dan `react-hooks/refs`.
