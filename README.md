# 🔥 Peta Kejadian Kebakaran Kota Cirebon — DPKP

Dashboard pemetaan dan analisis kejadian kebakaran berbasis web untuk **Dinas Pemadam Kebakaran dan Penyelamatan (DPKP) Kota Cirebon**. Aplikasi ini memvisualisasikan sebaran titik kejadian kebakaran secara interaktif lengkap dengan batas administratif kecamatan, statistik respons operasional, dan klasifikasi otomatis berbasis AI.

---

## ✨ Fitur Utama

- **Peta Interaktif & Pengelompokan Wilayah Bertingkat**
  - Visualisasi titik kejadian menggunakan **Leaflet.js** dan peta dasar **OpenStreetMap (OSM)**.
  - Mode pengelompokan titik fleksibel: **Titik Individual**, **Per Kota/Kabupaten**, **Per Kecamatan**, dan **Per Kelurahan/Desa** dengan fitur *drill-down* otomatis saat diklik.
  - Poligon batas administratif **Kota Cirebon** beserta **5 kecamatan** (*Harjamukti, Kejaksan, Kesambi, Lemahwungkuk, Pekalipan*) yang dapat diklik untuk memfilter data.
- **Filter Multi-Dimensi & Ringkasan Statistik (KPI)**
  - Filter berdasarkan Tahun, Bulan, Provinsi, Kabupaten/Kota, Kecamatan, Kelurahan/Desa, Dugaan Penyebab, Objek Terbakar, dan Status Kerugian.
  - Kalkulasi otomatis total kejadian, estimasi total kerugian, rata-rata waktu tempuh ke TKP, kecamatan terbanyak, dan penyebab dominan.
- **Detail Operasional Insiden**
  - Panel detail (*floating drawer* di desktop & *bottom sheet* di mobile) yang memuat waktu kejadian, kategori penyebab & objek, alamat lengkap, wilayah administratif, waktu ke TKP, durasi pemadaman, total waktu penanganan, luas terbakar, armada/unit, media pemadam, peleton, jumlah personel, unsur eksternal, *timeline* respons, hingga tautan langsung ke Google Maps.
- **Tema Terang & Gelap (Light / Dark Mode)**
  - Dukungan tampilan mode terang dan gelap lengkap dengan penyesuaian filter *tile* peta.
- **Otomasi Data & Normalisasi AI**
  - Terintegrasi dengan **Google Forms → Google Sheets → Google Apps Script**.
  - Penyaringan otomatis kolom data pribadi/sensitif (*allowlist* publik) sebelum data ditampilkan.
  - Ekstraksi koordinat otomatis dari tautan Google Maps, *Plus Code*, maupun alamat teks dengan validasi silang wilayah.
  - Pemrosesan batch menggunakan **Google Gemini API** untuk menyeragamkan pembagian wilayah administratif, kategori penyebab, objek terbakar, dan nominal taksiran kerugian.

---

## 🛠️ Teknologi yang Digunakan

- **Framework & Bahasa:** Next.js (App Router), React, TypeScript
- **Peta & Geospasial:** Leaflet.js, OpenStreetMap, GeoJSON Overpass / Nominatim
- **Styling:** Custom CSS Modular (`src/styles/`) dengan CSS Variables untuk Light/Dark Mode
- **Backend & Otomasi:** Google Sheets, Google Apps Script
- **AI Enrichment:** Google Gemini API (`gemini-3.5-flash-lite`)
- **Hosting & CI/CD:** Vercel (terhubung langsung dengan GitHub)