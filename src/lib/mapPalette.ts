/**
 * Sumber TUNGGAL warna elemen peta. Dipakai oleh gambar peta (IncidentMap) DAN legendanya,
 * sehingga swatch legenda selalu sama dengan garis/penanda yang benar-benar digambar.
 */
export type MapTheme = 'light' | 'dark';

/** Penanda kejadian (sama di kedua tema; ada stroke putih + bayangan agar terbaca di semua latar). */
export const PIN_COLOR = '#ef4444';
export const PIN_SELECTED_COLOR = '#dc2626';

/** Isi poligon wilayah (tidak bergantung tema). */
export const KEC_FILL = '#38bdf8';
export const KEC_FILL_SELECTED = '#0284c7';
export const DESA_FILL = '#34d399';
export const DESA_FILL_SELECTED = '#059669';

/** Warna garis batas: lebih terang di dark mode agar kontras terhadap tile gelap. */
export function boundaryColors(theme: MapTheme) {
  const dark = theme === 'dark';
  return {
    city: dark ? '#f87171' : '#dc2626',
    kec: dark ? '#38bdf8' : '#0284c7',
    desa: dark ? '#34d399' : '#059669',
  };
}

/** Kelas CSS pada garis batas: memberi halo tipis (lihat .boundary-line di map.css). */
export const BOUNDARY_CLASS = 'boundary-line';
