/**
 * Skala warna "jumlah kejadian" untuk wilayah di peta (poligon kecamatan/kel-desa dan pill penghitung).
 *
 * Prinsip:
 *  - Satu hue bertingkat (kuning → merah tua), makin banyak makin GELAP. Luminansnya menurun, jadi urutan tetap
 *    terbaca oleh penderita buta warna; angka juga selalu ditampilkan, warna bukan satu-satunya penanda.
 *  - Skala dihitung dari data yang sedang tampil (ikut filter). Batas kelas dibulatkan ke angka "bagus"
 *    (interval sama): lebih jujur daripada kuantil untuk data kecil, yang bisa memberi warna beda untuk 1 vs 2 kejadian.
 *  - Wilayah tanpa kejadian abu-abu netral, bukan kelas terendah.
 */

/** Terang → gelap. Selisih ΔE antar kelas bersebelahan ≥ 16 untuk penglihatan normal/deutan/protan/tritan. */
export const COUNT_PALETTE = ['#fde68a', '#fbbf24', '#f97316', '#dc2626', '#7f1d1d'] as const;
export const ZERO_FILL = '#94a3b8';

const TEXT_DARK = '#111827';
const TEXT_LIGHT = '#ffffff';

export interface CountClass {
  color: string;
  /** Warna teks yang terbaca (kontras ≥ 4.5:1) di atas `color`. */
  textColor: string;
  min: number;
  /** null = kelas terbuka ("21+"). */
  max: number | null;
  label: string;
}

export interface CountScale {
  classes: CountClass[];
  max: number;
  /** -1 untuk 0 kejadian; selain itu indeks kelas 0..n-1. */
  classOf(count: number): number;
  colorFor(count: number): string;
  textColorFor(count: number): string;
}

// ---- kontras (WCAG) ----
function channel(c: number): number {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
export function relativeLuminance(hex: string): number {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Teks gelap atau putih, mana yang kontrasnya lebih tinggi di atas latar `bg`. */
export function readableTextColor(bg: string): string {
  return contrastRatio(bg, TEXT_DARK) >= contrastRatio(bg, TEXT_LIGHT) ? TEXT_DARK : TEXT_LIGHT;
}

// ---- batas kelas ----
const NICE_STEPS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 100, 150, 200, 250, 300, 500, 1000];

function niceStep(raw: number): number {
  const hit = NICE_STEPS.find((s) => s >= raw);
  return hit ?? Math.ceil(raw / 100) * 100;
}

/** Indeks palet yang dipakai untuk n kelas (kelas tertinggi selalu yang paling gelap). */
const PALETTE_PICK: Record<number, number[]> = {
  1: [3],
  2: [1, 4],
  3: [0, 2, 4],
  4: [0, 1, 3, 4],
  5: [0, 1, 2, 3, 4],
};

export function buildCountScale(counts: number[]): CountScale {
  const positives = counts.filter((c) => Number.isFinite(c) && c > 0);
  const max = positives.length ? Math.max(...positives) : 0;

  const classes: CountClass[] = [];
  if (max > 0) {
    let upper: number[]; // batas atas tiap kelas tertutup; kelas terakhir terbuka
    let n: number;
    if (max <= 5) {
      n = max; // data sangat kecil: tiap angka punya kelas sendiri
      upper = Array.from({ length: n }, (_, i) => i + 1);
    } else {
      const step = niceStep(Math.ceil(max / 5));
      n = Math.min(5, Math.ceil(max / step));
      upper = Array.from({ length: n }, (_, i) => step * (i + 1));
    }
    const picks = PALETTE_PICK[Math.min(n, 5)] ?? PALETTE_PICK[5];
    for (let i = 0; i < n; i++) {
      const min = i === 0 ? 1 : upper[i - 1] + 1;
      const isLast = i === n - 1;
      const color = COUNT_PALETTE[picks[i]];
      classes.push({
        color,
        textColor: readableTextColor(color),
        min,
        max: isLast ? null : upper[i],
        label: isLast ? (min === max ? `${min}` : `${min}+`) : min === upper[i] ? `${min}` : `${min}–${upper[i]}`,
      });
    }
  }

  const classOf = (count: number): number => {
    if (!(count > 0) || classes.length === 0) return -1;
    for (let i = 0; i < classes.length; i++) {
      const hi = classes[i].max;
      if (hi === null || count <= hi) return i;
    }
    return classes.length - 1;
  };

  return {
    classes,
    max,
    classOf,
    colorFor: (count) => {
      const i = classOf(count);
      return i < 0 ? ZERO_FILL : classes[i].color;
    },
    textColorFor: (count) => {
      const i = classOf(count);
      return i < 0 ? TEXT_DARK : classes[i].textColor;
    },
  };
}
