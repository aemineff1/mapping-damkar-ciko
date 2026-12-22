import type { IncidentItem } from './types';

/** Label penyebab "tidak informatif": tidak boleh jadi "penyebab terbanyak". */
export const UNKNOWN_CAUSE = 'Belum Diketahui';
export const OTHER_CAUSE = 'Lainnya';

export interface CountRow {
  name: string;
  count: number;
  loss: number;
}

/** Median (genap dibulatkan). null bila kosong. */
export function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export const pctOf = (count: number, total: number): number =>
  total > 0 ? Math.round((count / total) * 100) : 0;

// ---------------------------------------------------------------------------------------------
// Korban jiwa & luka
// ---------------------------------------------------------------------------------------------
export interface CasualtyStats {
  meninggal: number;
  lukaBakar: number;
  lukaLain: number;
  luka: number; // bakar + lainnya
  selamat: number;
  /** Kejadian dengan ≥ 1 korban meninggal / luka. */
  incidentsWithDeath: number;
  incidentsWithInjury: number;
  /** Kejadian yang kolom korbannya terisi (minimal satu kolom) vs. belum dicatat sama sekali. */
  recorded: number;
  unrecorded: number;
  /** Kejadian yang isiannya memuat lebih dari satu angka (mis. "2 dewasa 1 anak") → perlu dicek. */
  ambiguous: number;
  total: number;
}

const num = (v: number | null) => (v === null ? 0 : v);

export function summarizeCasualties(items: IncidentItem[]): CasualtyStats {
  const s: CasualtyStats = {
    meninggal: 0, lukaBakar: 0, lukaLain: 0, luka: 0, selamat: 0,
    incidentsWithDeath: 0, incidentsWithInjury: 0, recorded: 0, unrecorded: 0, ambiguous: 0, total: items.length,
  };
  for (const it of items) {
    const fields = [it.korbanSelamat, it.korbanMeninggal, it.korbanLukaBakar, it.korbanLukaLain];
    if (fields.every((f) => f === null)) {
      s.unrecorded++;
      continue;
    }
    s.recorded++;
    if (it.korbanAmbigu) s.ambiguous++;
    s.selamat += num(it.korbanSelamat);
    s.meninggal += num(it.korbanMeninggal);
    s.lukaBakar += num(it.korbanLukaBakar);
    s.lukaLain += num(it.korbanLukaLain);
    if (num(it.korbanMeninggal) > 0) s.incidentsWithDeath++;
    if (num(it.korbanLukaBakar) + num(it.korbanLukaLain) > 0) s.incidentsWithInjury++;
  }
  s.luka = s.lukaBakar + s.lukaLain;
  return s;
}

/** Ringkasan korban satu kejadian untuk kartu detail, mis. "1 meninggal · 2 luka · 3 selamat". Kosong bila tidak ada korban. */
export function formatCasualtyLine(it: IncidentItem): string {
  const luka = num(it.korbanLukaBakar) + num(it.korbanLukaLain);
  return [
    num(it.korbanMeninggal) > 0 ? `${it.korbanMeninggal} meninggal` : '',
    luka > 0 ? `${luka} luka` : '',
    num(it.korbanSelamat) > 0 ? `${it.korbanSelamat} selamat` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export const hasCasualtyRecord = (it: IncidentItem): boolean =>
  [it.korbanSelamat, it.korbanMeninggal, it.korbanLukaBakar, it.korbanLukaLain].some((f) => f !== null);

/** Kejadian berkorban (meninggal/luka), urut: paling banyak meninggal, lalu paling banyak luka. */
export function incidentsWithCasualties(items: IncidentItem[]): IncidentItem[] {
  return items
    .filter((it) => num(it.korbanMeninggal) > 0 || num(it.korbanLukaBakar) + num(it.korbanLukaLain) > 0)
    .sort(
      (a, b) =>
        num(b.korbanMeninggal) - num(a.korbanMeninggal) ||
        num(b.korbanLukaBakar) + num(b.korbanLukaLain) - (num(a.korbanLukaBakar) + num(a.korbanLukaLain))
    );
}

// ---------------------------------------------------------------------------------------------
// Penyebab: pisahkan yang diketahui dari "Belum Diketahui" / "Lainnya"
// ---------------------------------------------------------------------------------------------
export interface CauseSplit {
  /** Penyebab yang benar-benar informatif, terbanyak lebih dulu. */
  known: CountRow[];
  unknownCount: number;
  otherCount: number;
  unknownPct: number;
  otherPct: number;
  total: number;
}

export function splitCauses(ranking: CountRow[], total: number): CauseSplit {
  let unknownCount = 0;
  let otherCount = 0;
  const known: CountRow[] = [];
  for (const row of ranking) {
    if (row.name === UNKNOWN_CAUSE) unknownCount += row.count;
    else if (row.name === OTHER_CAUSE) otherCount += row.count;
    else known.push(row);
  }
  return { known, unknownCount, otherCount, unknownPct: pctOf(unknownCount, total), otherPct: pctOf(otherCount, total), total };
}

/** Catatan pendek di bawah kartu/ringkasan penyebab, mis. "Belum diketahui 18% · Lainnya 7%". */
export function causeFootnote(split: CauseSplit): string {
  return [
    split.unknownCount > 0 ? `Belum diketahui ${split.unknownPct}%` : '',
    split.otherCount > 0 ? `Lainnya ${split.otherPct}%` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
