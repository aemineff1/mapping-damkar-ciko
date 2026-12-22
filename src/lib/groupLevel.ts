/**
 * Aturan "level pengelompokan" peta: wilayah mana yang ditampilkan sebagai pill/warna pada zoom tertentu.
 * Dipisahkan dari komponen peta agar bisa diuji tanpa Leaflet.
 */
export type AdminGroupLevel = 'kabupaten' | 'kecamatan' | 'desa' | 'point';

/** "auto" = mengikuti zoom. Kecamatan / desa / point = level dikunci pengguna (atau menempel setelah drill-down). */
export type GroupMode = 'auto' | 'kecamatan' | 'desa' | 'point';

export const INITIAL_CITY_ZOOM = 12; // Skala 3 km = tingkat Kota/Kab
export const KECAMATAN_ZOOM = 13; // Skala 1 km = tingkat Kecamatan
export const DESA_ZOOM = 14; // Skala 500 m = tingkat Kel/Desa
export const POINT_MIN_ZOOM = 15; // Zoom >= 15 pecah jadi pin individual

export function getGroupLevelByZoom(zoom: number): AdminGroupLevel {
  if (zoom <= INITIAL_CITY_ZOOM) return 'kabupaten';
  if (zoom === KECAMATAN_ZOOM) return 'kecamatan';
  if (zoom === DESA_ZOOM) return 'desa';
  return 'point';
}

/**
 * Level yang benar-benar dipakai. Level yang dikunci tetap berlaku saat zoom out
 * (inilah yang membuat "semua desa se-kota" bisa dilihat dari jauh), tetapi titik individu
 * selalu muncul begitu zoom cukup dekat untuk membaca pin.
 */
export function resolveGroupLevel(mode: GroupMode, zoom: number): AdminGroupLevel {
  if (mode === 'point') return 'point';
  if (mode === 'auto') return getGroupLevelByZoom(zoom);
  return zoom >= POINT_MIN_ZOOM ? 'point' : mode;
}

/** Poligon mana yang diwarnai menurut jumlah. Level Kota/Kab memberi gambaran per kecamatan; titik tidak diwarnai. */
export function paintLevelFor(level: AdminGroupLevel, colorOn: boolean): 'kecamatan' | 'desa' | null {
  if (!colorOn) return null;
  if (level === 'desa') return 'desa';
  if (level === 'kecamatan' || level === 'kabupaten') return 'kecamatan';
  return null;
}

/** Pill hanya angka bila level dipaksa lebih halus daripada zoom yang nyaman untuknya (nama jadi tooltip). */
export function isCompactPills(level: AdminGroupLevel, zoom: number): boolean {
  if (level === 'desa') return zoom < DESA_ZOOM;
  if (level === 'kecamatan') return zoom < KECAMATAN_ZOOM;
  return false;
}
