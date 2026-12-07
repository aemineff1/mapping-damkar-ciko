import { DASHBOARD_CONFIG } from './config';
import type { IncidentFilterState, IncidentItem } from './types';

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

export function parseRupiahToNumber(raw: string | number | null | undefined): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  }

  const s = String(raw || '').toLowerCase().trim();
  if (!s || s === '-' || s === '0' || /nihil|tidak\s*ada|kosong|belum/.test(s)) {
    return 0;
  }

  let multiplier = 1;
  if (/(?:^|[\s\d.,])(?:miliar|milyar|mil)\b/.test(s)) {
    multiplier = 1_000_000_000;
  } else if (/(?:^|[\s\d.,])m\b(?!\s*(?:2|²|persegi|meter|x\s*\d))/.test(s)) {
    multiplier = 1_000_000_000;
  } else if (/(?:^|[\s\d.,])(?:juta(?:an)?|jt)\b/.test(s)) {
    multiplier = 1_000_000;
  } else if (/(?:^|[\s\d.,])(?:ribu|rb)\b/.test(s)) {
    multiplier = 1_000;
  }

  const withoutThousandDots = s.replace(/\.(?=\d{3}(?!\d))/g, '');
  const numMatch = withoutThousandDots.match(/(\d+(?:[.,]\d+)?)/);
  if (!numMatch) return 0;

  const val = parseFloat(numMatch[1].replace(',', '.'));
  return Number.isNaN(val) ? 0 : Math.round(val * multiplier);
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
function parseDurationMinutes(raw: string): number | null {
  const s = String(raw || '').toLowerCase().trim();
  if (!s || /^[-–—.]+$/.test(s)) return null;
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

export function parseIncidentsFromCsv(csvText: string): IncidentItem[] {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) return [];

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
    radiusKm?: number;
  };
  const maxRadiusKm = serviceArea.radiusKm ?? 45;

  const seenIdBase = new Map<string, number>();
  const items: (IncidentItem & { sortKey: number })[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const row = matrix[r];
    if (!row.some(c => String(c || '').trim() !== '')) continue;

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
    const savedNominalStr = getCell(row, col.kerugianNominal).replace(/[^\d]/g, '');
    const savedNominal = savedNominalStr ? parseInt(savedNominalStr, 10) : 0;
    const kerugianNominal =
      savedNominal > 0 ? savedNominal : parseRupiahToNumber(kerugianAsli);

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
    const durasiMenit =
      parseDurationMinutes(durasiSheetRaw) ?? minutesBetween(awalPemadamanClock, selesaiClock);
    const durasiRaw = durasiSheetRaw || (durasiMenit !== null ? formatDurationMinutes(durasiMenit) : '');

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
      kerugianText:
        kerugianAsli ||
        (kerugianNominal > 0 ? formatRupiahCompact(kerugianNominal) : 'Nihil / Tidak Tercatat'),
      kerugianNominal,
      hasKerugian: kerugianNominal > 0,
      lat,
      lng,
      sumberTitik: sumberNorm.label,
      isInServiceArea,
      lastSync: getCell(row, col.lastSync),
    });
  }

  return sortIncidentsNewestFirst(items).map(({ sortKey: _omit, ...item }) => item);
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