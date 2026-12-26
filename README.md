# 🔥 Peta Kejadian Kebakaran Kota Cirebon — DPKP

Dashboard pemetaan dan analisis kejadian kebakaran berbasis web untuk **Dinas Pemadam Kebakaran dan Penyelamatan (DPKP) Kota Cirebon**. Aplikasi ini memvisualisasikan sebaran titik kejadian kebakaran secara interaktif lengkap dengan batas administratif kecamatan/kelurahan, heatmap kepadatan, statistik respons operasional, dan klasifikasi otomatis berbasis AI.

## ✨ Fitur Utama

- **Peta Interaktif, Heatmap & Kontrol Layer Ringkas**
  - Visualisasi titik kejadian menggunakan **Leaflet.js** dan peta dasar **OpenStreetMap (OSM)**.
  - Mode pengelompokan titik fleksibel (`Auto`, `Kota/Kab`, `Kecamatan`, `Kel/Desa`, `Titik kejadian`) dengan *drill-down* otomatis saat diklik.
  - Dropdown **Tampilan** tunggal (`Warna Wilayah`, `Heatmap` berbasis HTML5 Canvas tanpa dependensi eksternal, atau `Polos`) serta dropdown **Label** (`Full`, `Count`, `Hide`).
  - Poligon batas administratif **Kota Cirebon** beserta **5 kecamatan** (*Harjamukti, Kejaksan, Kesambi, Lemahwungkuk, Pekalipan*) dan kelurahan yang dapat diklik untuk memfilter data; wilayah Kab. Cirebon diberi penanda khusus **BKO**.
  - Badge wilayah aktif di atas peta saat memfilter `Kota/Kab`, `Kecamatan`, atau `Kel/Desa` lengkap dengan jumlah kejadian dan tombol cepat lepas filter (`×`).
- **Filter Berkelompok & Ringkasan Statistik (KPI)**
  - Filter terkelompok rapi (**Waktu**, **Wilayah**, dan **Filter Lanjutan** yang dapat dilipat) dengan label eksplisit di setiap dropdown; dropdown `Provinsi` otomatis disembunyikan bila hanya berisi satu nilai.
  - Kartu KPI transparan: rincian *Kota vs Kab/BKO*, progress bar & pill kelengkapan pencatatan kerugian (`terisi`, `nihil`, `kosong`, `cek`), badge kepatuhan **`SPM ≤ 15 mnt`**, serta penanda lingkup wilayah induk pada kartu *Kecamatan Terbanyak* & *Kel/Desa Terbanyak*.
  - Daftar kejadian sebelah kiri menampilkan **20 item pertama** dengan tombol `Tampilkan 20 lagi` / `Tampilkan semua` (dan otomatis meluas saat memilih pin dari peta).
- **Detail Operasional Insiden & Ekspor CSV**
  - Panel detail (*floating drawer* di desktop & *bottom sheet* di mobile) dengan header sticky solid, badge akurasi sumber titik/tanggal (`sumberTitik`, `tanggalSumber`), status kepatuhan SPM pada waktu ke TKP, rincian armada/personel/korban, *timeline* respons, dan tautan Google Maps.
  - Tombol **Ekspor CSV** di topbar untuk mengunduh data terfilter (UTF-8 BOM, format tanggal seragam ISO `YYYY-MM-DD`, jam `HH:mm`, label status rapi, dan urutan terbaru → terlama).
- **Mode Terang/Gelap & Dwi-Bahasa (`ID / EN`)**
  - Dukungan mode terang/gelap dan pergantian bahasa **Indonesia / Inggris** tanpa kedipan saat muat ulang (*pre-paint script* di `layout.tsx`).
- **Mode Embed (`?embed=1`)**
  - Bisa disematkan ke situs lain lewat `<iframe>` dengan menambahkan parameter `?embed=1` untuk tampilan header ringkas + tombol `Buka penuh ↗`. Kode iframe siap salin tersedia di modal Info (`i`).
- **Otomasi Data & Revalidasi On-Demand**
  - Terintegrasi dengan **Google Forms → Google Sheets → Google Apps Script** (penyaringan kolom PII, ekstraksi koordinat tautan Google Maps/Plus Code, normalisasi wilayah/penyebab/objek/kerugian lewat **Google Gemini API**).
  - Endpoint `POST /api/revalidate` agar tombol **Muat Ulang** maupun trigger Apps Script dapat langsung menyegarkan cache data tanpa menunggu interval 60 detik.

## 🛠️ Teknologi yang Digunakan

- **Framework & Bahasa:** Next.js (App Router), React, TypeScript
- **Peta & Geospasial:** Leaflet.js, OpenStreetMap, GeoJSON Overpass / Nominatim, Canvas Heatmap (`src/lib/heatmapLayer.ts`)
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
- **Layer Heatmap & Dropdown Kontrol Peta**: Menambahkan layer **Heatmap** berbasis HTML5 Canvas (`src/lib/heatmapLayer.ts`) tanpa dependensi eksternal, menggabungkan mode visual ke dropdown **Tampilan** (`Warna Wilayah` / `Heatmap` / `Polos`), dan menambahkan dropdown **Label** (`Full` / `Count` / `Hide`).
- **Badge Wilayah Aktif & Koreksi Legenda**: Menampilkan info wilayah aktif (`Kel./Desa` · `Kec.` + jumlah kejadian + tombol lepas filter `×`) langsung di atas peta, serta menyelaraskan judul legenda (`Jumlah kejadian per kecamatan (poligon)` pada zoom Kota/Kab) dan catatan BKO.
- **Filter Berkelompok & Transparansi KPI/SPM**: Mengelompokkan filter menjadi *Waktu*, *Wilayah* (menyembunyikan `Provinsi` tunggal), dan *Filter Lanjutan* lipat; menambahkan rincian *Kota vs Kab/BKO*, meter & pill kelengkapan kerugian, badge kepatuhan `SPM ≤ 15 mnt`, dan keterangan lingkup induk pada KPI peringkat.
- **Detail Kejadian, Paginasi Daftar & Ekspor CSV**: Menambahkan badge akurasi (`sumberTitik`, `tanggalSumber`) & status SPM di drawer detail dengan header sticky solid, membatasi tampilan daftar awal menjadi 20 item (`Tampilkan 20 lagi` / `Tampilkan semua`), dan menambahkan **Ekspor CSV** dengan tanggal seragam `YYYY-MM-DD`.
- **Redesign UI, Logo & Perapian Tablet**: Logo SVG pita api geometris (`public/logo.svg` & `src/app/icon.svg`), font *Plus Jakarta Sans*, glass toolbar/legend/drawer, penghapusan file tak terpakai (`src/lib/csvParser.ts`), dan grid KPI 4×2 di tablet (`600–1023px`) tanpa duplikasi subtitle.
- **Revalidate On-Demand (`POST /api/revalidate`)**: Menambahkan endpoint revalidasi cache bertag `incidents` (mendukung same-origin untuk tombol `Muat Ulang` dan `REVALIDATE_SECRET` untuk trigger Google Apps Script).
- **Mode Embed (`?embed=1`) & Tutorial**: Header ringkas dengan tautan `Buka penuh ↗` saat dibuka dalam iframe, plus panduan dan tombol salin kode iframe di modal Info (`i`).
- **Dukungan Bahasa `ID / EN` Lengkap**: Terjemahan Inggris menyeluruh pada panel filter, kartu & modal KPI, `StatsSummary`, modal Info (`i`), dan skrip *pre-paint* `damkar-lang` di `layout.tsx`.
- **Perbaikan Stacking Context Modal KPI**: Modal rincian KPI dirender langsung ke `document.body` via `createPortal` agar tidak tertutup kontrol atau legenda peta.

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
