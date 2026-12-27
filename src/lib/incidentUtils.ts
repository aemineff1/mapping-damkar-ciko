import { DASHBOARD_CONFIG } from './config';
import type { IncidentFilterState, IncidentItem, KerugianStatus } from './types';

export interface IncidentRecord {
  id: string;
  timestamp: string;
  tanggal: string; // YYYY-MM-DD
  waktu: string; // HH:mm
  sortKey: number; // Epoch ms untuk urutkan terbaru di atas
  jenisKejadian: string;
  lokasi: string;
  mapsUrl: string;
  lat: number | null;
  lng: number | null;
  hasValidCoords: boolean;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  wilayahKoordinat: string;
  sumberTitik: string;
  isGeocodeFailed: boolean;
  objekAsli: string;
  objekRapih: string;
  penyebabAsli: string;
  penyebabRapih: string;
  kerugianAsli: string;
  kerugianNominal: number;
  luasTerbakar: string;
  armada: string;
  personel: string;
  peleton: string;
  responseTime: string;
  unsurEksternal: string;
  keterangan: string;
}

export const ORDERED_MONTHS = [
  { value: '01', label: 'Januari' },
  { value: '02', label: 'Februari' },
  { value: '03', label: 'Maret' },
  { value: '04', label: 'April' },
  { value: '05', label: 'Mei' },
  { value: '06', label: 'Juni' },
  { value: '07', label: 'Juli' },
  { value: '08', label: 'Agustus' },
  { value: '09', label: 'September' },
  { value: '10', label: 'Oktober' },
  { value: '11', label: 'November' },
  { value: '12', label: 'Desember' },
] as const;

export const FULL_MONTH_NAMES: Record<string, string> = {
  '01': 'Januari',
  '02': 'Februari',
  '03': 'Maret',
  '04': 'April',
  '05': 'Mei',
  '06': 'Juni',
  '07': 'Juli',
  '08': 'Agustus',
  '09': 'September',
  '10': 'Oktober',
  '11': 'November',
  '12': 'Desember',
  '1': 'Januari',
  '2': 'Februari',
  '3': 'Maret',
  '4': 'April',
  '5': 'Mei',
  '6': 'Juni',
  '7': 'Juli',
  '8': 'Agustus',
  '9': 'September',
};

export const SHORT_MONTH_NAMES: Record<string, string> = {
  '01': 'Jan',
  '02': 'Feb',
  '03': 'Mar',
  '04': 'Apr',
  '05': 'Mei',
  '06': 'Jun',
  '07': 'Jul',
  '08': 'Agu',
  '09': 'Sep',
  '10': 'Okt',
  '11': 'Nov',
  '12': 'Des',
  '1': 'Jan',
  '2': 'Feb',
  '3': 'Mar',
  '4': 'Apr',
  '5': 'Mei',
  '6': 'Jun',
  '7': 'Jul',
  '8': 'Agu',
  '9': 'Sep',
};

const HARI_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export const KECAMATAN_KOTA_CIREBON = [
  'Harjamukti',
  'Kejaksan',
  'Kesambi',
  'Lemahwungkuk',
  'Pekalipan',
] as const;

export const KELURAHAN_TO_KEC_KOTA: Record<string, string> = {
  kesambi: 'Kesambi',
  drajat: 'Kesambi',
  karyamulya: 'Kesambi',
  pekiringan: 'Kesambi',
  sunyaragi: 'Kesambi',
  harjamukti: 'Harjamukti',
  argasunya: 'Harjamukti',
  kalijaga: 'Harjamukti',
  kecapi: 'Harjamukti',
  larangan: 'Harjamukti',
  kejaksan: 'Kejaksan',
  kebonbaru: 'Kejaksan',
  'kebon baru': 'Kejaksan',
  kesenden: 'Kejaksan',
  sukapura: 'Kejaksan',
  lemahwungkuk: 'Lemahwungkuk',
  kasepuhan: 'Lemahwungkuk',
  panjunan: 'Lemahwungkuk',
  pegambiran: 'Lemahwungkuk',
  pekalipan: 'Pekalipan',
  jagasatru: 'Pekalipan',
  pulasaren: 'Pekalipan',
  pekalangan: 'Pekalipan',
};

export const KECAMATAN_KAB_CIREBON = [
  'Arjawinangun', 'Astanajapura', 'Babakan', 'Beber', 'Ciledug',
  'Ciwaringin', 'Depok', 'Dukupuntang', 'Gebang', 'Gegesik',
  'Gempol', 'Greged', 'Gunungjati', 'Jamblang', 'Kaliwedi',
  'Kapetakan', 'Karangsembung', 'Karangwareng', 'Kedawung', 'Klangenan',
  'Lemahabang', 'Losari', 'Mundu', 'Pabedilan', 'Pabuaran',
  'Palimanan', 'Pangenan', 'Panguragan', 'Pasaleman', 'Plered',
  'Plumbon', 'Sedong', 'Sumber', 'Suranenggala', 'Susukan',
  'Susukanlebak', 'Talun', 'Tengah Tani', 'Waled', 'Weru',
] as const;

export const ADMIN_CANONICAL_MAP: Record<string, string> = {
  'lemah wungku': 'Lemahwungkuk',
  'lemah wungkuk': 'Lemahwungkuk',
  'lemahwungku': 'Lemahwungkuk',
  'lemahwungkuk': 'Lemahwungkuk',
  'kesepuhan': 'Kasepuhan',
  'karyamula': 'Karyamulya',
  'karya mulya': 'Karyamulya',
  'karyamulya': 'Karyamulya',
  'kebon baru': 'Kebonbaru',
  'kebonbaru': 'Kebonbaru',
  'kejaksaan': 'Kejaksan',
  'kejaksan': 'Kejaksan',
  'gunung jati': 'Gunungjati',
  'gunungjati': 'Gunungjati',
  'tengahtani': 'Tengah Tani',
  'tengah tani': 'Tengah Tani',
  'karang sembung': 'Karangsembung',
  'karangsembung': 'Karangsembung',
  'karang wareng': 'Karangwareng',
  'karangwareng': 'Karangwareng',
  'susukan lebak': 'Susukanlebak',
  'susukanlebak': 'Susukanlebak',
  'astana japura': 'Astanajapura',
  'astanajapura': 'Astanajapura',
  'lemah abang': 'Lemahabang',
  'lemahabang': 'Lemahabang',
};

const NON_ADMIN_WORDS_REGEX =
  /\b(?:residence|perumahan|perum|komplek|komp|blok|gang|gg|jalan|jl|jln|depan|dpn|samping|smping|belakang|blkg|seberang|dekat|area|sekitar|terminal|pasar|sma|smk|smp|sd|masjid|mushola|gerai|kantor|toko|ruko)\b/i;

export function normalizeSumberTitik(rawSumber: string): {
  label: string;
  isFailed: boolean;
} {
  const s = String(rawSumber || '').trim();
  if (!s || s === '-') {
    return { label: 'Belum Terpetakan', isFailed: false };
  }
  if (/^gagal(?:\||$)/i.test(s)) {
    return { label: 'Perlu Cek Lokasi', isFailed: true };
  }
  return { label: s, isFailed: false };
}

const WORD_NUMBERS: Record<string, number> = {
  seorang: 1, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10,
};

/**
 * Jumlah orang dari isian bebas: "1 orang" → 1, "-" / "nihil" / "tidak ada" → 0, kosong → null (belum dicatat),
 * "dua orang" → 2. Bila ada lebih dari satu angka ("2 dewasa 1 anak") dipakai angka pertama dan ditandai ambigu.
 */
export function parsePersonCount(raw: string | number | null | undefined): { n: number | null; ambiguous: boolean } {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw >= 0 ? { n: Math.round(raw), ambiguous: false } : { n: null, ambiguous: false };
  const s = String(raw ?? '').toLowerCase().trim();
  if (!s) return { n: null, ambiguous: false };
  if (/^(?:[-‐–—−.]+|nihil|nol|tidak\s*ada(?:\s+korban)?|tdk\s*ada(?:\s+korban)?|tanpa(?:\s+korban)?|kosong)$/.test(s)) {
    return { n: 0, ambiguous: false };
  }
  const tokens = s.match(/\d+|\b(?:seorang|satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh)\b/g) || [];
  if (tokens.length === 0) return { n: null, ambiguous: true }; // teks tanpa angka: tidak terbaca
  const values = tokens.map((t) => (/^\d+$/.test(t) ? parseInt(t, 10) : WORD_NUMBERS[t]));
  const n = values[0];
  return { n, ambiguous: values.length > 1 || n > 100 };
}

const LOSS_UNIT_MULT: Record<string, number> = {
  miliar: 1e9, milyar: 1e9, m: 1e9,
  juta: 1e6, jt: 1e6, mil: 1e6, // "mil" = million = juta (bukan miliar)
  ribu: 1e3, rb: 1e3, k: 1e3,
};

export type LossParseStatus = 'Tercatat' | 'Nihil' | 'Tidak Diisi' | 'Perlu Dicek' | 'Tidak Terbaca';

/** Angka gaya Indonesia: "1.500.000" / "1000.000" / "1,5" / "2.5" / "1,500". */
function parseIdNumber(str: string): number {
  if (/^\d+(?:\.\d{3})+(?:,\d+)?$/.test(str)) return parseFloat(str.replace(/\./g, '').replace(',', '.'));
  if (/^\d+(?:,\d{3})+(?:\.\d+)?$/.test(str)) return parseFloat(str.replace(/,/g, ''));
  return parseFloat(str.replace(',', '.'));
}

/**
 * Isian bebas "Perkiraan kerugian aset" → Rupiah + status. Algoritmanya SAMA dengan
 * parseRupiahDetailed_ di Kerugian.gs (Apps Script); ubah keduanya bersamaan.
 */
export function parseRupiahDetailed(raw: string | number | null | undefined): {
  nominal: number;
  status: LossParseStatus;
  note: string;
} {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0
      ? { nominal: Math.round(raw), status: 'Tercatat', note: '' }
      : { nominal: 0, status: 'Nihil', note: '' };
  }
  const original = String(raw ?? '').trim();
  if (!original) return { nominal: 0, status: 'Tidak Diisi', note: '' };

  const s = original
    .toLowerCase()
    .replace(/\d+(?:[.,]\d+)?\s*(?:m2|m²|m\s*persegi|meter\w*)(?![a-z])/g, ' ')
    .replace(/\brp\b\.?|\bidr\b/g, ' ')
    .replace(/\+\/-|\+-|[±~≈]|\bsekitar\b|\bkurang\s+lebih\b|\blebih\s+kurang\b|\bkl\b\.?|\bperkiraan\b|\btaksiran\b|\bsebesar\b|\bsenilai\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (/^[-–—.\s]*$/.test(s)) {
    return /^[-–—.\s]+$/.test(original)
      ? { nominal: 0, status: 'Nihil', note: '' }
      : { nominal: 0, status: 'Tidak Terbaca', note: 'tidak ada nilai uang' };
  }
  if (/^(?:0|nihil|tidak\s*ada|tdk\s*ada|kosong|tanpa(?:\s+kerugian)?|tidak\s+ada\s+kerugian)$/.test(s)) {
    return { nominal: 0, status: 'Nihil', note: '' };
  }

  const tokenRx = /(\d+(?:[.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)\s*(miliar|milyar|juta(?:an)?|jt|ribu|rb|mil|k|m)?(?![a-z0-9²])/g;
  const tokens: { num: number; unit: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRx.exec(s)) !== null) {
    const unit = m[2] ? (m[2] === 'jutaan' ? 'juta' : m[2]) : '';
    tokens.push({ num: parseIdNumber(m[1]), unit, start: m.index, end: m.index + m[0].length });
  }
  const valid = tokens.filter((t) => Number.isFinite(t.num));
  if (valid.length === 0) return { nominal: 0, status: 'Tidak Terbaca', note: 'tidak ada angka' };

  const mult = (t: { unit: string }) => (t.unit ? LOSS_UNIT_MULT[t.unit] : 1);
  const rangeSep = /^\s*(?:-|–|—|s\/d|s\.d\.?|sd|sampai|hingga|to|atau|\/)\s*$/;
  let nominal: number;
  let review = '';

  if (valid.length === 1) {
    const t = valid[0];
    nominal = t.num * mult(t);
    if (!t.unit && t.num < 1000) review = 'angka tanpa satuan';
    if (t.unit === 'mil') review = '"mil" dibaca juta';
  } else {
    const gaps: string[] = [];
    for (let i = 0; i < valid.length - 1; i++) gaps.push(s.slice(valid[i].end, valid[i + 1].start));
    if (gaps.every((g) => rangeSep.test(g))) {
      const units = valid.map((t) => t.unit);
      for (let i = units.length - 2; i >= 0; i--) if (!units[i]) units[i] = units[i + 1];
      const vals = valid.map((t, i) => t.num * (units[i] ? LOSS_UNIT_MULT[units[i]] : 1));
      nominal = (Math.min(...vals) + Math.max(...vals)) / 2;
      review = 'rentang, dipakai nilai tengah';
    } else {
      const eff = valid.map((t, i) => {
        if (t.unit) return { v: t.num * LOSS_UNIT_MULT[t.unit], mult: LOSS_UNIT_MULT[t.unit] };
        const prev = i > 0 ? valid[i - 1] : null;
        if (prev && prev.unit && t.num < 1000) {
          const mm = LOSS_UNIT_MULT[prev.unit] / 1000;
          return { v: t.num * mm, mult: mm };
        }
        return null;
      });
      const complete = eff.every((e) => e !== null);
      let descending = complete;
      for (let i = 0; complete && i < eff.length - 1; i++) {
        if (!(eff[i]!.mult > eff[i + 1]!.mult)) descending = false;
      }
      if (complete && descending) {
        nominal = eff.reduce((acc, e) => acc + e!.v, 0);
      } else {
        const first = valid.filter((t) => t.unit)[0] || valid[0];
        nominal = first.num * mult(first);
        review = 'beberapa nilai, dipakai yang pertama';
      }
    }
  }

  nominal = Math.round(nominal);
  if (!Number.isFinite(nominal) || nominal < 0) return { nominal: 0, status: 'Tidak Terbaca', note: 'nilai tidak valid' };
  if (!review && nominal >= 1e9) review = 'nilai ≥ Rp 1 M, mohon diverifikasi';
  if (nominal > 5e11) review = 'nilai tidak wajar';
  return { nominal, status: review ? 'Perlu Dicek' : 'Tercatat', note: review };
}

export function parseRupiahToNumber(raw: string | number | null | undefined): number {
  return parseRupiahDetailed(raw).nominal;
}

function lossStatusFromLabel(label: string): KerugianStatus | null {
  switch (label.trim().toLowerCase()) {
    case 'tercatat': return 'ok';
    case 'nihil': return 'nihil';
    case 'perlu dicek': return 'review';
    case 'tidak diisi':
    case 'tidak terbaca': return 'unknown';
    default: return null;
  }
}

/**
 * Menentukan nominal + status kerugian.
 * - Sheet sudah memakai Kerugian.gs (kolom Kerugian_Status ada) → percaya nilai sheet.
 * - Sheet lama → hitung ulang dari teks isian (parser baru menang atas angka tersimpan yang mungkin salah).
 */
function resolveKerugian(
  raw: string,
  savedNominal: number,
  statusLabel: string
): { nominal: number; status: KerugianStatus } {
  const fromSheet = lossStatusFromLabel(statusLabel);
  if (fromSheet) return { nominal: savedNominal, status: fromSheet };

  const parsed = parseRupiahDetailed(raw);
  if (parsed.status === 'Tidak Terbaca') {
    return savedNominal > 0
      ? { nominal: savedNominal, status: 'review' }
      : { nominal: 0, status: 'unknown' };
  }
  const status: KerugianStatus =
    parsed.status === 'Tercatat' ? 'ok'
    : parsed.status === 'Nihil' ? 'nihil'
    : parsed.status === 'Tidak Diisi' ? 'unknown'
    : 'review';
  return { nominal: parsed.nominal, status };
}

function kerugianLabel(status: KerugianStatus, nominal: number): string {
  if (nominal > 0) return formatRupiahCompact(nominal);
  if (status === 'unknown') return 'Belum dicatat';
  if (status === 'review') return 'Perlu dicek';
  return 'Nihil';
}

function fnv1aHash36(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function buildStableIncidentId(
  timestamp: string,
  lokasi: string,
  tanggal: string,
  waktu: string,
  occurrenceCount = 0
): string {
  const baseKey = [
    String(timestamp || '').trim(),
    String(lokasi || '').trim().toLowerCase(),
    String(tanggal || '').trim(),
    String(waktu || '').trim(),
  ].join('|');

  const digest = fnv1aHash36(baseKey);
  const datePart = tanggal || 'nodate';
  return occurrenceCount > 0
    ? `inc-${digest}-${datePart}-${occurrenceCount}`
    : `inc-${digest}-${datePart}`;
}

export function cleanAdminLabel(
  raw: string,
  level: 'desa' | 'kec' | 'kab' | 'prov'
): string {
  let s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s || s === '-') return '';

  if (level === 'desa') {
    s = s.replace(/^(?:(?:Kelurahan|Kel\.?|Desa|Ds\.?)\s+)+/i, '').trim();
    if (!s || /^(?:kel|kelurahan|desa|ds|kec|kecamatan)\b/i.test(s) || NON_ADMIN_WORDS_REGEX.test(s)) {
      return '';
    }
    if (ADMIN_CANONICAL_MAP[s.toLowerCase()]) {
      return ADMIN_CANONICAL_MAP[s.toLowerCase()];
    }
  } else if (level === 'kec') {
    if (s.toLowerCase() === 'api') return 'Harjamukti';
    s = s
      .replace(/^(?:(?:Kecamatan|Kecematan|Kec\.?)\s+)+/i, '')
      .replace(/\s+(?:kota\s+|kab\.?\s*)?cirebon$/i, '')
      .trim();
    if (!s || /^(?:kec|kecamatan)\.?$/i.test(s) || NON_ADMIN_WORDS_REGEX.test(s)) {
      return '';
    }
    if (ADMIN_CANONICAL_MAP[s.toLowerCase()]) {
      return ADMIN_CANONICAL_MAP[s.toLowerCase()];
    }
  } else if (level === 'kab') {
    s = s
      .replace(/^(?:(?:Kabupaten|Kab\.?)\s+)+/i, 'Kab. ')
      .replace(/\s+(?:Provinsi|Prov\.?|Jawa\s+Barat|Jabar|Jawa\s+Tengah|Jateng|Jawa\s+Timur|Jatim)$/i, '')
      .trim();
  } else if (level === 'prov') {
    s = s.replace(/^Provinsi\s+/i, '').trim();
    if (/^west\s*java$/i.test(s)) return 'Jawa Barat';
    if (/^central\s*java$/i.test(s)) return 'Jawa Tengah';
    if (/^east\s*java$/i.test(s)) return 'Jawa Timur';
  }

  return s
    .toLowerCase()
    .replace(/\b\w/g, ch => ch.toUpperCase())
    .replace(/\bKab\.\s*/g, 'Kab. ');
}

function extractAdminFromLokasiText(rawLokasi: string): {
  desa: string;
  kecamatan: string;
  kabupaten: string;
} {
  const s = String(rawLokasi || '').replace(/\([^)]*\)/g, ' ');
  if (!s || s.trim() === '-') return { desa: '', kecamatan: '', kabupaten: '' };

  const kelMatch = s.match(
    /\b(?:(?:Kelurahan|Desa|Kel\.?|Ds\.?)\s+)+([A-Za-z\s]+?)(?=\s*(?:\d|,|\.|Kec|Kota|Kab|Cirebon|Prov|Jawa|Jabar|Perum|Blok|Gang|Gg|Depan|Belakang|Samping)|$)/i
  );
  const kecMatch = s.match(
    /\b(?:(?:Kecamatan|Kecematan|Kec\.?)\s+)+([A-Za-z\s]+?)(?=\s*(?:\d|,|\.|Kota|Kab|Cirebon|Prov|Jawa|Jabar|Kode|Perum|Blok|Gang|Gg|Depan|Belakang|Samping)|$)/i
  );
  const kabMatch = s.match(
    /\b(?:(?:Kabupaten|Kota|Kab\.?)\s+)+([A-Za-z\s]+?)(?=\s*(?:\d|,|\.|Prov|Jawa|Jabar|Jateng|Jatim|Kode|Indonesia)|$)/i
  );

  return {
    desa: kelMatch ? cleanAdminLabel(kelMatch[1], 'desa') : '',
    kecamatan: kecMatch ? cleanAdminLabel(kecMatch[1], 'kec') : '',
    kabupaten: kabMatch ? cleanAdminLabel(kabMatch[0], 'kab') : '',
  };
}

export function resolveAdminHierarchy(params: {
  desa?: string;
  kecamatan?: string;
  kabupaten?: string;
  provinsi?: string;
  rawLokasi?: string;
  lat?: number | null;
  lng?: number | null;
}): {
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
} {
  const fromText = extractAdminFromLokasiText(params.rawLokasi || '');
  const desa = cleanAdminLabel(params.desa || '', 'desa') || fromText.desa;
  let kecamatan = cleanAdminLabel(params.kecamatan || '', 'kec') || fromText.kecamatan;
  let kabupaten = cleanAdminLabel(params.kabupaten || '', 'kab') || fromText.kabupaten;
  let provinsi = cleanAdminLabel(params.provinsi || '', 'prov');

  if (kecamatan && ADMIN_CANONICAL_MAP[kecamatan.toLowerCase()]) {
    kecamatan = ADMIN_CANONICAL_MAP[kecamatan.toLowerCase()];
  }

  if (desa && KELURAHAN_TO_KEC_KOTA[desa.toLowerCase()]) {
    kecamatan = KELURAHAN_TO_KEC_KOTA[desa.toLowerCase()];
    kabupaten = 'Kota Cirebon';
  }

  if (
    kecamatan &&
    KECAMATAN_KOTA_CIREBON.some(k => k.toLowerCase() === kecamatan.toLowerCase())
  ) {
    kabupaten = 'Kota Cirebon';
  } else if (
    kecamatan &&
    KECAMATAN_KAB_CIREBON.some(k => k.toLowerCase() === kecamatan.toLowerCase())
  ) {
    kabupaten = 'Kab. Cirebon';
  }

  if ((!kabupaten || /^cirebon$/i.test(kabupaten)) && params.lat != null && params.lng != null) {
    if (params.lat >= -6.79 && params.lat <= -6.68 && params.lng >= 108.51 && params.lng <= 108.59) {
      kabupaten = 'Kota Cirebon';
    } else if (params.lat >= -6.95 && params.lat <= -6.55 && params.lng >= 108.35 && params.lng <= 108.85) {
      kabupaten = 'Kab. Cirebon';
    }
  }

  if (!provinsi && kabupaten && /cirebon|indramayu|majalengka|kuningan/i.test(kabupaten)) {
    provinsi = 'Jawa Barat';
  }

  return { desa, kecamatan, kabupaten, provinsi };
}

function normalizeDateYMD(rawDate: string, fallbackTs = ''): string {
  const tryParse = (val: string): string => {
    const s = String(val || '').trim();
    if (!s) return '';
    const iso = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (iso) {
      return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
    }
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
    return '';
  };

  return tryParse(rawDate) || tryParse(fallbackTs);
}

function normalizeTimeHM(rawTime: string, fallbackTs = ''): string {
  const s = String(rawTime || '').trim();
  const timeMatch = s.match(/(\d{1,2})[:.](\d{2})/);
  if (timeMatch) {
    const hh = Math.min(23, parseInt(timeMatch[1], 10)).toString().padStart(2, '0');
    const mm = Math.min(59, parseInt(timeMatch[2], 10)).toString().padStart(2, '0');
    return `${hh}:${mm}`;
  }

  const tsTime = String(fallbackTs || '').match(/\b(\d{1,2}):(\d{2})/);
  if (tsTime) {
    return `${tsTime[1].padStart(2, '0')}:${tsTime[2].padStart(2, '0')}`;
  }

  return '00:00';
}

function computeIncidentSortKey(tanggalYmd: string, waktuHm: string, timestamp: string): number {
  if (tanggalYmd) {
    const parsed = Date.parse(`${tanggalYmd}T${waktuHm || '00:00'}:00+07:00`);
    if (!Number.isNaN(parsed)) return parsed;
  }
  const tsParsed = Date.parse(String(timestamp || '').replace(' ', 'T') + '+07:00');
  return Number.isNaN(tsParsed) ? 0 : tsParsed;
}

function formatDateIndonesian(ymd: string): {
  hari: string;
  tanggalFormatted: string;
  year: string;
  month: string;
} {
  const m = ymd.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) {
    return { hari: '', tanggalFormatted: ymd || '-', year: '', month: '' };
  }
  const [, year, month, dayStr] = m;
  const dayNum = parseInt(dayStr, 10);
  const monthLabel = SHORT_MONTH_NAMES[month] || month;
  const dt = new Date(Date.UTC(parseInt(year, 10), parseInt(month, 10) - 1, dayNum));
  const hari = Number.isNaN(dt.getTime()) ? '' : HARI_ID[dt.getUTCDay()];
  return {
    hari,
    tanggalFormatted: `${dayNum} ${monthLabel} ${year}`,
    year,
    month,
  };
}

function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Batas wajar waktu menuju TKP. Di atas ini hampir pasti salah input (mis. jam dikira menit). */
const MAX_TRAVEL_MINUTES = 240;

/**
 * Durasi dalam menit dari isian bebas: "12", "12 menit", "1 jam 20 menit", "1,5 jam".
 * Jam dinding seperti "14.35" / "14:35" BUKAN durasi dan ditolak (null) — sebelumnya
 * parser mengambil angka pertama sehingga "14.35" terbaca sebagai 14 menit.
 */
const MAX_HANDLING_MINUTES = 720;

function parseDurationMinutes(raw: string): number | null {
  const s = String(raw || '').toLowerCase().trim();
  if (!s || /^[-−–—.]+$/.test(s)) return null;
  if (/^[-−–—]\s*\d/.test(s)) return null;
  if (/^\d{1,2}\s*[:.]\s*\d{2}(\s*(wib|wit|wita))?$/.test(s)) return null;

  const jam = s.match(/(\d+(?:[.,]\d+)?)\s*jam/);
  const menit = s.match(/(\d+(?:[.,]\d+)?)\s*(?:menit|mnt|min)\b/);
  if (jam || menit) {
    const h = jam ? parseFloat(jam[1].replace(',', '.')) : 0;
    const m = menit ? parseFloat(menit[1].replace(',', '.')) : 0;
    return Math.round(h * 60 + m);
  }

  const plain = s.match(/^(\d+(?:[.,]\d+)?)$/);
  return plain ? Math.round(parseFloat(plain[1].replace(',', '.'))) : null;
}

/** Jam dinding "14.35" / "14:35" / "14.35 WIB" → menit sejak 00:00, atau null. */
function parseClockMinutes(raw: string): number | null {
  const m = String(raw || '').match(/(?:^|[^\d])([01]?\d|2[0-3])\s*[:.]\s*([0-5]\d)(?!\d)/);
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
}

function formatClock(totalMinutes: number | null): string {
  if (totalMinutes === null) return '';
  const hh = Math.floor(totalMinutes / 60).toString().padStart(2, '0');
  const mm = (totalMinutes % 60).toString().padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Selisih berangkat → tiba (menit). Menangani lewat tengah malam (23:55 → 00:08 = 13). */
function travelMinutesFromClock(dep: number | null, arr: number | null): number | null {
  if (dep === null || arr === null) return null;
  const diff = (arr - dep + 1440) % 1440;
  return diff <= MAX_TRAVEL_MINUTES ? diff : null;
}

/** Ambil jam yang tertulis setelah label di teks bebas: "Waktu tiba dilokasi : 14.35". */
function extractLabeledClock(text: string, label: RegExp): number | null {
  const src = String(text || '');
  const rx = new RegExp(`(?:${label.source})\\s*[:=]?\\s*(\\d{1,2}\\s*[:.]\\s*\\d{2})`, 'i');
  const m = src.match(rx);
  return m ? parseClockMinutes(m[1]) : null;
}

const LABEL_MENUJU = /(?:waktu\s*)?(?:menuju|berangkat)\s*(?:ke\s*)?(?:tkp|lokasi)?/;
const LABEL_TIBA = /(?:waktu\s*)?tiba\s*(?:di\s*)?(?:lokasi|tkp)/;

/**
 * Sisakan hanya narasi timeline: buang pasangan "label : -" / "label :" yang kosong (template
 * form yang tidak diisi) dan pasangan "Waktu tiba dilokasi : 14.35" yang jamnya sudah
 * ditampilkan terstruktur sebagai langkah berangkat/tiba.
 */
function cleanTimelineText(raw: string): string {
  const pairWithClock = (label: RegExp) =>
    new RegExp(`(?:${label.source})\\s*[:=]?\\s*\\d{1,2}\\s*[:.]\\s*\\d{2}(?:\\s*wib)?`, 'gi');
  return String(raw || '')
    .replace(
      /\b(?:waktu|jam|pukul)\s+[a-z ]{2,30}?\s*:\s*[-–—]?\s*(?=(?:waktu|jam|pukul)\b|$)/gi,
      ''
    )
    .replace(pairWithClock(LABEL_TIBA), '')
    .replace(pairWithClock(LABEL_MENUJU), '')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;|·-]+|[\s,;|·-]+$/g, '')
    .trim();
}

/** Pelaksana = pos/kantor tempat petugas berangkat. */
const POS_BERANGKAT: { match: RegExp; label: string }[] = [
  { match: /\bbima\b/i, label: 'Kantor DPKP Bima' },
  { match: /\bharjamukti\b/i, label: 'Pos DPKP Harjamukti' },
];

function normalizePosBerangkat(raw: string): string {
  const s = String(raw || '').trim();
  if (!s || /^[-–—]+$/.test(s)) return '';
  const known = POS_BERANGKAT.find((p) => p.match.test(s));
  if (known) return known.label;
  return /^lainnya$/i.test(s) ? '' : s;
}

/** "1 jam 45 menit" / "25 menit" dari total menit. */
export function formatDurationMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} menit`;
  return m === 0 ? `${h} jam` : `${h} jam ${m} menit`;
}

/** Selisih a → b dalam menit (menangani lewat tengah malam), null bila salah satu kosong. */
function minutesBetween(a: number | null, b: number | null): number | null {
  return a === null || b === null ? null : (b - a + 1440) % 1440;
}

export function sortIncidentsNewestFirst<T extends { sortKey?: number; tanggal?: string; pukul?: string }>(
  list: T[]
): T[] {
  return [...list].sort((a, b) => {
    const ka = a.sortKey ?? 0;
    const kb = b.sortKey ?? 0;
    if (kb !== ka) return kb - ka;
    const da = `${a.tanggal || ''} ${a.pukul || ''}`;
    const db = `${b.tanggal || ''} ${b.pukul || ''}`;
    return db.localeCompare(da);
  });
}

export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const cleanText = String(csvText || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function normHeader(h: string): string {
  return String(h || '')
    .toLowerCase()
    .replace(/[:._/()-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let lastColumnDiagnosticKey = '';

/**
 * Cadangan bila sheet belum memakai Kerugian.gs (tanpa kolom Duplikat_Dari): sembunyikan laporan ganda.
 * Satu kejadian = tanggal sama + selisih jam ≤ 30 menit + lokasi sama (teks, tautan Maps, atau koordinat ≤ 100 m).
 * Yang dipertahankan: isian paling lengkap; seri → kiriman paling akhir. Algoritma sama dengan markDuplicates_ di Kerugian.gs.
 */
function dropDuplicateItems<T extends IncidentItem>(items: T[]): { kept: T[]; dropped: number } {
  const normText = (v: string) => (v || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
  const minutesOf = (hhmm: string): number | null => {
    const mt = (hhmm || '').match(/(\d{1,2}):(\d{2})/);
    return mt && hhmm !== '00:00' ? parseInt(mt[1], 10) * 60 + parseInt(mt[2], 10) : null;
  };
  const mapsKey = (u: string) => (/^https?:\/\//i.test(u || '') ? u.split('?')[0].toLowerCase() : '');
  const completeness = (it: T) =>
    [
      it.waktuKeTkpMenit !== null, !!it.berangkatPukul, !!it.tibaPukul, !!it.selesaiPukul,
      it.kerugianNominal > 0, !!it.luas && it.luas !== '-', it.jumlahPersonel !== '-',
      it.unsurEksternal !== '-', it.penyebabRapih !== 'Belum Diketahui', it.lat !== null,
    ].filter(Boolean).length;

  const info = items.map((it, i) => ({
    i, tgl: it.tanggal, min: minutesOf(it.pukul), lok: normText(it.lokasi), maps: mapsKey(it.mapsUrl),
    lat: it.lat, lng: it.lng, score: completeness(it),
  }));
  const sameWhere = (a: (typeof info)[number], b: (typeof info)[number]) =>
    (a.lok !== '' && a.lok !== normText('-') && a.lok === b.lok) ||
    (a.maps !== '' && a.maps === b.maps) ||
    (a.lat !== null && a.lng !== null && b.lat !== null && b.lng !== null &&
      haversineDistanceKm(a.lat, a.lng, b.lat, b.lng) <= 0.1);
  const sameTime = (a: (typeof info)[number], b: (typeof info)[number]) => {
    if (a.min === null || b.min === null) return true;
    const d = Math.abs(a.min - b.min);
    return Math.min(d, 1440 - d) <= 30;
  };

  const parent = info.map((x) => x.i);
  const find = (x: number): number => {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  const byDate = new Map<string, typeof info>();
  info.forEach((x) => { if (x.tgl) byDate.set(x.tgl, [...(byDate.get(x.tgl) || []), x]); });
  byDate.forEach((g) => {
    for (let a = 0; a < g.length; a++)
      for (let b = a + 1; b < g.length; b++)
        if (sameWhere(g[a], g[b]) && sameTime(g[a], g[b])) parent[find(g[a].i)] = find(g[b].i);
  });

  const clusters = new Map<number, typeof info>();
  info.forEach((x) => clusters.set(find(x.i), [...(clusters.get(find(x.i)) || []), x]));
  const drop = new Set<number>();
  clusters.forEach((c) => {
    if (c.length < 2) return;
    const primary = [...c].sort((p, q) => q.score - p.score || q.i - p.i)[0];
    c.forEach((x) => { if (x.i !== primary.i) drop.add(x.i); });
  });
  return { kept: items.filter((_, i) => !drop.has(i)), dropped: drop.size };
}

export function parseIncidentsFromCsv(csvText: string): IncidentItem[] {
  return parseIncidentsDetailed(csvText).incidents;
}

/** Sama seperti parseIncidentsFromCsv, plus jumlah laporan ganda yang disembunyikan (untuk transparansi di UI). */
export function parseIncidentsDetailed(csvText: string): { incidents: IncidentItem[]; duplicatesHidden: number } {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) return { incidents: [], duplicatesHidden: 0 };

  const headers = matrix[0].map(h => h.trim());
  const normHeaders = headers.map(normHeader);

  const findCol = (patterns: RegExp[]): number => {
    for (const rx of patterns) {
      const idx = normHeaders.findIndex(h => rx.test(h));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const col = {
    timestamp: findCol([/\btimestamp\b/]),
    hari: findCol([/^hari$/]),
    tanggal: findCol([/tanggal\s*kejadian/, /^tanggal$/]),
    waktu: findCol([/\bpukul\b/, /\bwaktu\s*kejadian\b/, /\bjam\b/]),
    lokasi: findCol([/lokasi\s*kejadian/, /\btkp\b/, /lokasi|alamat/]),
    maps: findCol([/\bmaps\b/, /\bkoordinat\b/, /\bshareloc\b/, /\bpin\b/]),
    lat: headers.indexOf('Latitude'),
    lng: headers.indexOf('Longitude'),
    desa: headers.indexOf('Desa_Kelurahan'),
    kecamatan: headers.indexOf('Kecamatan'),
    kabupaten: headers.indexOf('Kabupaten_Kota'),
    provinsi: headers.indexOf('Provinsi'),
    sumber: headers.indexOf('Sumber_Titik'),
    lastSync: headers.indexOf('Last_Sync'),
    penyebabAsli: findCol([/^(?!penyebab\s*rapih).*\bpenyebab\b/, /\bdugaan\b/]),
    penyebabRapih: headers.indexOf('Penyebab_Rapih'),
    objekAsli: findCol([/^(?!objek\s*rapih).*\b(?:objek|obyek)\b/]),
    objekRapih: headers.indexOf('Objek_Rapih'),
    kerugianAsli: findCol([/^(?!kerugian\s*nominal).*\b(?:kerugian|taksiran)\b/]),
    kerugianNominal: headers.indexOf('Kerugian_Nominal'),
    kerugianStatus: headers.indexOf('Kerugian_Status'),
    korbanSelamat: findCol([/\bkorban\s*jiwa\s*selamat\b/, /\bjiwa\s*selamat\b/]),
    korbanMeninggal: findCol([/\bkorban\s*jiwa\s*meninggal\b/, /\bmeninggal\b/]),
    korbanLukaBakar: findCol([/\bluka\s*bakar\b/]),
    korbanLukaLain: findCol([/\bluka\s*lain/]),
    duplikatDari: headers.indexOf('Duplikat_Dari'),
    luas: findCol([/\bluas\b/]),
    armada: findCol([/\bunit\b/, /\barmada\b/]),
    timeline: findCol([/\btimeline\b/, /\bkronologi\b/]),
    berangkat: findCol([
      /\bwaktu\s*menuju\s*(?:tkp|lokasi)\b/,
      /\bmenuju\s*(?:tkp|lokasi)\b/,
      /^(?!.*\b(?:pelaksana|pos|kantor)\b).*\b(?:waktu|jam|pukul)\s*berangkat\b/,
    ]),
    tiba: findCol([
      /\b(?:waktu|jam|pukul)\s*tiba\b/,
      /\btiba\s*(?:di\s*)?(?:lokasi|tkp)\b/,
    ]),
    // Harus persis "Pelaksana": header "Petugas pelaksana eksternal ..." BUKAN pos berangkat.
    pelaksana: findCol([/^pelaksana$/]),
    awalPemadaman: findCol([/\bawal\s*pemadaman\b/]),
    awalPendinginan: findCol([/\bawal\s*pendinginan\b/]),
    selesai: findCol([/\bselesai\s*operasi\b/, /^selesai$/]),
    personel: findCol([/\bjumlah\s*personel\b/, /\bpersonel\b/]),
    peleton: findCol([/\bpeleton\b/, /\bregu\b/, /\bshift\b/]),
    waktuKeTkp: findCol([/\bwaktu\s*ke\s*tkp\b/, /\bresponse\s*time\b/, /\bwaktu\s*tanggap\b/]),
    durasiPemadaman: findCol([/\bdurasi\s*pemadaman\b/, /\blama\s*pemadaman\b/]),
    durasi: findCol([/\bdurasi\b/]),
    unsurEksternal: findCol([/\bunsur\b/, /\beksternal\b/, /\bbantuan\b/, /\binstansi\b/]),
    status: findCol([/\bstatus\b/, /\bketerangan\b/]),
  };

  const getCell = (row: string[], idx: number): string =>
    idx >= 0 && idx < row.length ? String(row[idx] || '').trim() : '';

  // Diagnostik: bantu menemukan header sheet yang tidak dikenali (muncul di log server, sekali per susunan header).
  const missingGroups: string[] = [];
  if (col.berangkat < 0 && col.tiba < 0 && col.waktuKeTkp < 0) {
    missingGroups.push('waktu respons (menuju TKP / tiba di lokasi / waktu ke TKP)');
  }
  if (col.pelaksana < 0) missingGroups.push('Pelaksana');
  const diagKey = `${missingGroups.join(',')}|${headers.join('|')}`;
  if (missingGroups.length > 0 && diagKey !== lastColumnDiagnosticKey) {
    lastColumnDiagnosticKey = diagKey;
    console.warn(
      `[parseIncidents] Kolom tidak ditemukan: ${missingGroups.join('; ')}. Header sheet: ${headers.join(' | ')}`
    );
  }

  const serviceArea = DASHBOARD_CONFIG.serviceArea as {
    centerLat: number;
    centerLng: number;
    maxRadiusKm?: number;
  };
  const maxRadiusKm = serviceArea.maxRadiusKm ?? 45;

  const seenIdBase = new Map<string, number>();
  const items: (IncidentItem & { sortKey: number })[] = [];
  let duplicatesHidden = 0;

  for (let r = 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row.some(c => String(c || '').trim() !== '')) continue;

    // Kerugian.gs menandai laporan ganda lewat kolom Duplikat_Dari: sembunyikan dari statistik.
    if (col.duplikatDari >= 0 && getCell(row, col.duplikatDari)) {
      duplicatesHidden++;
      continue;
    }

    const timestamp = getCell(row, col.timestamp);
    const rawTanggal = getCell(row, col.tanggal);
    const tanggal = normalizeDateYMD(rawTanggal, timestamp);
    const waktu = normalizeTimeHM(getCell(row, col.waktu), timestamp);
    const lokasi = getCell(row, col.lokasi);

    const rawLat = parseFloat(getCell(row, col.lat).replace(',', '.'));
    const rawLng = parseFloat(getCell(row, col.lng).replace(',', '.'));
    const hasValidCoords =
      Number.isFinite(rawLat) &&
      Number.isFinite(rawLng) &&
      rawLat >= -11.5 &&
      rawLat <= 6.5 &&
      rawLng >= 94.5 &&
      rawLng <= 141.5;

    const lat = hasValidCoords ? rawLat : null;
    const lng = hasValidCoords ? rawLng : null;

    const isInServiceArea =
      lat !== null &&
      lng !== null &&
      haversineDistanceKm(serviceArea.centerLat, serviceArea.centerLng, lat, lng) <= maxRadiusKm;

    const admin = resolveAdminHierarchy({
      desa: getCell(row, col.desa),
      kecamatan: getCell(row, col.kecamatan),
      kabupaten: getCell(row, col.kabupaten),
      provinsi: getCell(row, col.provinsi),
      rawLokasi: lokasi,
      lat,
      lng,
    });

    const dateMeta = formatDateIndonesian(tanggal);
    const sumberNorm = normalizeSumberTitik(getCell(row, col.sumber));
    const kerugianAsli = getCell(row, col.kerugianAsli);
    const rawNominal = getCell(row, col.kerugianNominal).trim();
    let savedNominal = 0;
    if (rawNominal) {
      // Tangani notasi ilmiah dari Google Sheets CSV (mis. "5e+06", "2.5e+08", "1e+09")
      if (/^[+-]?\d+(?:\.\d+)?e[+-]?\d+$/i.test(rawNominal)) {
        const parsed = Number(rawNominal);
        savedNominal = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
      } else {
        const savedNominalStr = rawNominal.replace(/[^\d]/g, '');
        savedNominal = savedNominalStr ? parseInt(savedNominalStr, 10) : 0;
      }
    }
    const loss = resolveKerugian(kerugianAsli, savedNominal, getCell(row, col.kerugianStatus));
    const korban = {
      selamat: parsePersonCount(getCell(row, col.korbanSelamat)),
      meninggal: parsePersonCount(getCell(row, col.korbanMeninggal)),
      lukaBakar: parsePersonCount(getCell(row, col.korbanLukaBakar)),
      lukaLain: parsePersonCount(getCell(row, col.korbanLukaLain)),
    };
    const kerugianNominal = loss.nominal;

    const baseKey = `${timestamp}|${lokasi.toLowerCase()}|${tanggal}|${waktu}`;
    const count = seenIdBase.get(baseKey) || 0;
    seenIdBase.set(baseKey, count + 1);

    const objekAsli = getCell(row, col.objekAsli);
    const objekRapih = getCell(row, col.objekRapih) || objekAsli || 'Lainnya';
    const penyebabRaw = getCell(row, col.penyebabAsli);
    const penyebabRapih = getCell(row, col.penyebabRapih) || penyebabRaw || 'Belum Diketahui';

    const wilayahRingkas = [
      admin.desa ? `Kel/Desa ${admin.desa}` : '',
      admin.kecamatan ? `Kec. ${admin.kecamatan}` : '',
      admin.kabupaten,
    ]
      .filter(Boolean)
      .join(', ');

    const waktuKeTkpRaw = getCell(row, col.waktuKeTkp);
    const berangkatRaw = getCell(row, col.berangkat);
    const tibaRaw = getCell(row, col.tiba);
    const timelineRaw = getCell(row, col.timeline);
    const durasiPemadamanRaw = getCell(row, col.durasiPemadaman);
    const durasiSheetRaw = getCell(row, col.durasi) || durasiPemadamanRaw;
    const awalPemadamanClock = parseClockMinutes(getCell(row, col.awalPemadaman));
    const awalPendinginanClock = parseClockMinutes(getCell(row, col.awalPendinginan));
    const selesaiClock = parseClockMinutes(getCell(row, col.selesai));

    // Jam berangkat & tiba: kolom khusus dulu, lalu teks berlabel di kolom timeline / waktu ke TKP.
    const textSources = `${timelineRaw} ${waktuKeTkpRaw}`;
    const berangkatClock =
      parseClockMinutes(berangkatRaw) ?? extractLabeledClock(textSources, LABEL_MENUJU);
    const tibaClock = parseClockMinutes(tibaRaw) ?? extractLabeledClock(textSources, LABEL_TIBA);

    // Waktu ke TKP (menit): durasi yang diisi petugas → selisih jam tiba − berangkat →
    // "Waktu menuju TKP" bila ternyata berisi durasi. Nilai di luar batas wajar dibuang.
    // Durasi penanganan: isian sheet → selisih awal pemadaman s/d selesai operasi.
    // (Total penanganan TIDAK boleh jatuh ke waktu ke TKP: itu dua hal berbeda.)
    const fallbackDurasi = minutesBetween(awalPemadamanClock, selesaiClock);
    const durasiMenit =
      parseDurationMinutes(durasiSheetRaw) ??
      (fallbackDurasi !== null && fallbackDurasi <= MAX_HANDLING_MINUTES ? fallbackDurasi : null);
    const isNegativeDurationRaw = /^[-−–—]\s*\d/.test(durasiSheetRaw.trim());
    const durasiRaw =
      (isNegativeDurationRaw ? '' : durasiSheetRaw) ||
      (durasiMenit !== null ? formatDurationMinutes(durasiMenit) : '');

    const keTkpCandidate =
      parseDurationMinutes(waktuKeTkpRaw) ??
      travelMinutesFromClock(berangkatClock, tibaClock) ??
      (berangkatClock === null ? parseDurationMinutes(berangkatRaw) : null);
    const waktuKeTkpMenit =
      keTkpCandidate !== null && keTkpCandidate >= 0 && keTkpCandidate <= MAX_TRAVEL_MINUTES
        ? keTkpCandidate
        : null;

    items.push({
      id: buildStableIncidentId(timestamp, lokasi, tanggal, waktu, count),
      sortKey: computeIncidentSortKey(tanggal, waktu, timestamp),
      hari: getCell(row, col.hari) || dateMeta.hari,
      tanggal,
      tanggalFormatted: dateMeta.tanggalFormatted,
      tanggalSumber: rawTanggal ? 'Form' : 'Timestamp',
      pukul: waktu,
      pukulFormatted: waktu ? `${waktu} WIB` : '-',
      year: dateMeta.year,
      month: dateMeta.month,
      lokasi: lokasi || '-',
      mapsUrl: getCell(row, col.maps),
      provinsi: admin.provinsi,
      kabupaten: admin.kabupaten,
      kecamatan: admin.kecamatan,
      desa: admin.desa,
      wilayahRingkas: wilayahRingkas || admin.kabupaten || '-',
      objek: objekAsli || objekRapih,
      objekRapih,
      status: getCell(row, col.status) || 'Selesai',
      penyebabRaw: penyebabRaw || '-',
      penyebabRapih,
      waktuKeTkpMenit,
      durasiPemadamanMenit: durasiMenit,
      durasi: durasiRaw || '-',
      unit: getCell(row, col.armada) || '-',
      luas: getCell(row, col.luas) || '-',
      timeline: cleanTimelineText(timelineRaw),
      berangkatPukul: formatClock(berangkatClock),
      tibaPukul: formatClock(tibaClock),
      pelaksana: getCell(row, col.pelaksana),
      awalPemadamanPukul: formatClock(awalPemadamanClock),
      awalPendinginanPukul: formatClock(awalPendinginanClock),
      selesaiPukul: formatClock(selesaiClock),
      totalDiLokasiMenit: minutesBetween(tibaClock, selesaiClock),
      posBerangkat: normalizePosBerangkat(getCell(row, col.pelaksana)),
      peleton: getCell(row, col.peleton) || '-',
      jumlahPersonel: getCell(row, col.personel) || '-',
      unsurEksternal: getCell(row, col.unsurEksternal) || '-',
      kerugianText: kerugianLabel(loss.status, kerugianNominal),
      kerugianStatus: loss.status,
      korbanSelamat: korban.selamat.n,
      korbanMeninggal: korban.meninggal.n,
      korbanLukaBakar: korban.lukaBakar.n,
      korbanLukaLain: korban.lukaLain.n,
      korbanAmbigu:
        korban.selamat.ambiguous || korban.meninggal.ambiguous || korban.lukaBakar.ambiguous || korban.lukaLain.ambiguous,
      kerugianNominal,
      hasKerugian: kerugianNominal > 0,
      lat,
      lng,
      sumberTitik: sumberNorm.label,
      isInServiceArea,
      lastSync: getCell(row, col.lastSync),
    });
  }

  let finalItems = items;
  if (col.duplikatDari < 0) {
    const { kept, dropped } = dropDuplicateItems(items);
    finalItems = kept;
    duplicatesHidden += dropped;
  }

  return {
    incidents: sortIncidentsNewestFirst(finalItems).map((row) => {
      const item: IncidentItem & { sortKey?: number } = { ...row };
      delete item.sortKey;
      return item;
    }),
    duplicatesHidden,
  };
}

export function formatRupiahCompact(nominal: number): string {
  if (!nominal || nominal <= 0) return 'Rp 0';
  if (nominal >= 1_000_000_000) {
    return `Rp ${(nominal / 1_000_000_000).toFixed(2).replace(/\.00$/, '').replace('.', ',')} M`;
  }
  if (nominal >= 1_000_000) {
    return `Rp ${(nominal / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')} Jt`;
  }
  return `Rp ${nominal.toLocaleString('id-ID')}`;
}

export const formatShortRupiah = formatRupiahCompact;

export function filterIncidents(
  incidents: IncidentItem[],
  filters: IncidentFilterState
): IncidentItem[] {
  return incidents.filter((item) => {
    if (filters.year && (item.year || '').trim() !== filters.year.trim()) {
      return false;
    }

    if (filters.month) {
      const targetMonth = filters.month.trim().padStart(2, '0');
      const itemMonth = (item.month || '').trim().padStart(2, '0');
      if (itemMonth !== targetMonth) return false;
    }

    if (
      filters.province &&
      (item.provinsi || '').trim().toLowerCase() !== filters.province.trim().toLowerCase()
    ) {
      return false;
    }

    if (
      filters.kabupaten &&
      (item.kabupaten || '').trim().toLowerCase() !== filters.kabupaten.trim().toLowerCase()
    ) {
      return false;
    }

    if (
      filters.kecamatan &&
      (item.kecamatan || '').trim().toLowerCase() !== filters.kecamatan.trim().toLowerCase()
    ) {
      return false;
    }

    if (
      filters.desa &&
      (item.desa || '').trim().toLowerCase() !== filters.desa.trim().toLowerCase()
    ) {
      return false;
    }

    if (
      filters.cause &&
      (item.penyebabRapih || '').trim().toLowerCase() !== filters.cause.trim().toLowerCase()
    ) {
      return false;
    }

    if (
      filters.object &&
      (item.objekRapih || '').trim().toLowerCase() !== filters.object.trim().toLowerCase()
    ) {
      return false;
    }

    if (filters.lossMode === 'with_loss') {
      const hasLoss = Boolean(item.hasKerugian || (item.kerugianNominal && item.kerugianNominal > 0));
      if (!hasLoss) return false;
    } else if (filters.lossMode === 'no_loss') {
      const hasLoss = Boolean(item.hasKerugian || (item.kerugianNominal && item.kerugianNominal > 0));
      if (hasLoss) return false;
    }

    return true;
  });
}