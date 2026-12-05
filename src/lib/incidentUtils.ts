import { DASHBOARD_CONFIG } from './config';
import {
  CauseCategory,
  IncidentFilterState,
  IncidentItem,
  ObjectCategory,
} from './types';

export const ORDERED_MONTHS: ReadonlyArray<{ value: string; label: string; short: string }> = [
  { value: '01', label: 'Januari', short: 'Jan' },
  { value: '02', label: 'Februari', short: 'Feb' },
  { value: '03', label: 'Maret', short: 'Mar' },
  { value: '04', label: 'April', short: 'Apr' },
  { value: '05', label: 'Mei', short: 'Mei' },
  { value: '06', label: 'Juni', short: 'Jun' },
  { value: '07', label: 'Juli', short: 'Jul' },
  { value: '08', label: 'Agustus', short: 'Agu' },
  { value: '09', label: 'September', short: 'Sep' },
  { value: '10', label: 'Oktober', short: 'Okt' },
  { value: '11', label: 'November', short: 'Nov' },
  { value: '12', label: 'Desember', short: 'Des' },
];

export const FULL_MONTH_NAMES: Record<string, string> = Object.fromEntries(
  ORDERED_MONTHS.map((m) => [m.value, m.label])
);

export const SHORT_MONTH_NAMES: Record<string, string> = Object.fromEntries(
  ORDERED_MONTHS.map((m) => [m.value, m.short])
);

const KOTA_CIREBON_KECAMATAN = [
  'Harjamukti',
  'Kejaksan',
  'Kesambi',
  'Lemahwungkuk',
  'Pekalipan',
];

const KAB_CIREBON_KECAMATAN = [
  'Arjawinangun',
  'Astanajapura',
  'Babakan',
  'Beber',
  'Ciledug',
  'Ciwaringin',
  'Depok',
  'Dukupuntang',
  'Gebang',
  'Gegesik',
  'Gempol',
  'Greged',
  'Gunungjati',
  'Jamblang',
  'Kaliwedi',
  'Kapetakan',
  'Karangsembung',
  'Karangwareng',
  'Kedawung',
  'Klangenan',
  'Lemahabang',
  'Losari',
  'Mundu',
  'Pabedilan',
  'Pabuaran',
  'Palimanan',
  'Pangenan',
  'Panguragan',
  'Pasaleman',
  'Plered',
  'Plumbon',
  'Sedong',
  'Sumber',
  'Suranenggala',
  'Susukan',
  'Susukanlebak',
  'Talun',
  'Tengah Tani',
  'Waled',
  'Weru',
];

const ADMIN_CANONICAL_MAP: Record<string, string> = {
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

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function normalizeProvinsiName(raw: string): string {
  const cleaned = toTitleCase(String(raw || '').replace(/^provinsi\s+/i, '').trim());
  if (!cleaned) return '';
  if (/^west\s*java$/i.test(cleaned)) return 'Jawa Barat';
  if (/^central\s*java$/i.test(cleaned)) return 'Jawa Tengah';
  if (/^east\s*java$/i.test(cleaned)) return 'Jawa Timur';
  if (/^special\s*capital\s*region\s*of\s*jakarta$/i.test(cleaned)) return 'DKI Jakarta';
  return cleaned;
}

function cleanAdminName(raw: string, prefixPattern: RegExp): string {
  const cleaned = String(raw || '')
    .replace(/\(kab\.?\s*cirebon\)/gi, '')
    .replace(/\(kota\s*cirebon\)/gi, '')
    .replace(prefixPattern, '')
    .trim();
  if (!cleaned || /^(?:kel|kelurahan|desa|ds|kec|kecamatan)\.?$/i.test(cleaned)) {
    return '';
  }
  const titled = toTitleCase(cleaned);
  return ADMIN_CANONICAL_MAP[titled.toLowerCase()] || titled;
}

function extractDesaFromLokasi(lokasi: string): string {
  const match = String(lokasi || '').match(
    /\b(?:(?:kelurahan|desa|kel\.?|ds\.?)\s+)+([a-zA-Z\s]+?)(?=\s*(?:\d|,|\.|kec|kota|kab|prov|$))/i
  );
  if (!match) return '';
  return cleanAdminName(match[1], /^(?:(?:kelurahan|kel\.?|desa|ds\.?)\s+)+/i);
}

function extractKecamatanFromLokasi(lokasi: string): string {
  const match = String(lokasi || '').match(
    /\b(?:(?:kecamatan|kec\.?)\s+)+([a-zA-Z\s]+?)(?=\s*(?:,|\.|kota|kab|prov|$))/i
  );
  if (!match) return '';
  return cleanAdminName(match[1], /^(?:(?:kecamatan|kec\.?)\s+)+/i);
}

function normalizeAdminHierarchy(
  rawProv: string,
  rawKab: string,
  rawKec: string,
  rawDesa: string,
  rawLokasi = ''
) {
  let provinsi = normalizeProvinsiName(rawProv);
  let kabupaten = toTitleCase(String(rawKab || '').trim());
  let kecamatan = cleanAdminName(rawKec, /^(?:(?:kecamatan|kec\.?)\s+)+/i);
  let desa = cleanAdminName(rawDesa, /^(?:(?:kelurahan|kel\.?|desa|ds\.?)\s+)+/i);

  // Blokir kata non-wilayah (misal "Residence", "Perumahan", "Blok") atau nama Kota/Kab
  if (
    /^(?:kab\.?|kabupaten|kota)\s*cirebon$/i.test(kecamatan) ||
    /\b(?:residence|perumahan|komplek|blok|gang|gg|jalan|jl)\b/i.test(kecamatan)
  ) {
    kecamatan = '';
  }

  // Fallback: jika kecamatan atau desa kosong/ngaco, ambil dari teks Lokasi Kejadian
  if (!kecamatan && rawLokasi) {
    kecamatan = extractKecamatanFromLokasi(rawLokasi);
  }
  if (!desa && rawLokasi) {
    desa = extractDesaFromLokasi(rawLokasi);
  }

  if (kecamatan && ADMIN_CANONICAL_MAP[kecamatan.toLowerCase()]) {
    kecamatan = ADMIN_CANONICAL_MAP[kecamatan.toLowerCase()];
  }

  if (kecamatan && KOTA_CIREBON_KECAMATAN.some((k) => k.toLowerCase() === kecamatan.toLowerCase())) {
    kabupaten = 'Kota Cirebon';
    if (!provinsi) provinsi = 'Jawa Barat';
  } else if (
    kecamatan &&
    KAB_CIREBON_KECAMATAN.some((k) => k.toLowerCase() === kecamatan.toLowerCase())
  ) {
    kabupaten = 'Kabupaten Cirebon';
    if (!provinsi) provinsi = 'Jawa Barat';
  } else if (/kab/i.test(kabupaten) && /cirebon/i.test(kabupaten)) {
    kabupaten = 'Kabupaten Cirebon';
    if (!provinsi) provinsi = 'Jawa Barat';
  } else if (/kota/i.test(kabupaten) && /cirebon/i.test(kabupaten)) {
    kabupaten = 'Kota Cirebon';
    if (!provinsi) provinsi = 'Jawa Barat';
  }

  return { provinsi, kabupaten, kecamatan, desa };
}

export function normalizeCauseFallback(raw: string): CauseCategory {
  const text = String(raw || '').trim();
  if (!text || text === '-' || /\b(?:belum\s+diketahui|dalam\s+penyelidikan|penyelidikan|lidik)\b/i.test(text)) {
    return 'Belum Diketahui';
  }
  if (/\b(?:lalai|kelalaian|ceroboh|lupa\s*matikan|puntung|rokok|merokok|anak\s*main)\b/i.test(text)) {
    return 'Kelalaian Manusia';
  }
  if (/\b(?:bakar\s*sampah|pembakaran\s*sampah|membakar\s*sampah|bakar\s*lahan|ilalang|rumput)\b/i.test(text)) {
    return 'Pembakaran Sampah/Lahan';
  }
  if (/\b(?:korslet|korsleting|konslet|arus\s*pendek|listrik|kabel|trafo|panel|mcb)\b/i.test(text)) {
    return 'Korsleting Listrik';
  }
  if (/\b(?:gas|kompor|lpg|elpiji|regulator|tabung\s*gas)\b/i.test(text)) {
    return 'Kebocoran Gas';
  }
  if (/\b(?:petir|kemarau|angin|cuaca|alam)\b/i.test(text)) {
    return 'Alam/Cuaca';
  }
  return 'Lainnya';
}

export function normalizeObjectFallback(raw: string): ObjectCategory {
  const text = String(raw || '').trim();
  if (!text || text === '-') return 'Lainnya';

  if (/\b(?:rumah|kontrakan|kos|kost|hunian|dapur|kamar|atap|plafon)\b/i.test(text)) {
    return 'Rumah Tinggal';
  }
  if (/\b(?:lahan|tanah\s*kosong|ilalang|alang|rumput|kebun|bambu|sampah|semak|hutan|sawah)\b/i.test(text)) {
    return 'Lahan / Ilalang / Sampah';
  }
  if (/\b(?:kabel|tiang\s*listrik|trafo|panel|mcb|kwh|gardu)\b/i.test(text)) {
    return 'Kabel / Tiang Listrik / Trafo';
  }
  if (/\b(?:mobil|motor|kendaraan|truk|bus|angkot|becak|brio|avanza|pick\s*up)\b/i.test(text)) {
    return 'Kendaraan';
  }
  if (/\b(?:ruko|toko|warung|kios|gudang|pabrik|bengkel|kafe|cafe|restoran|minimarket|pasar|lapak)\b/i.test(text)) {
    return 'Tempat Usaha / Ruko / Gudang';
  }
  if (/\b(?:sekolah|kantor|masjid|mushola|gereja|rs|rumah\s*sakit|puskesmas|kampus|gedung)\b/i.test(text)) {
    return 'Fasilitas Umum / Sekolah / Kantor';
  }
  return 'Lainnya';
}

export function extractDateParts(rawDate: string): { year: string; month: string; day: string } {
  const s = String(rawDate || '').trim();
  if (!s) return { year: '', month: '', day: '' };

  const isoMatch = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (isoMatch) {
    return {
      year: isoMatch[1],
      month: isoMatch[2].padStart(2, '0'),
      day: isoMatch[3].padStart(2, '0'),
    };
  }

  const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmyMatch) {
    return {
      year: dmyMatch[3],
      month: dmyMatch[2].padStart(2, '0'),
      day: dmyMatch[1].padStart(2, '0'),
    };
  }

  return { year: '', month: '', day: '' };
}

export function formatIndonesianDate(rawDate: string): string {
  const { year, month, day } = extractDateParts(rawDate);
  if (!year || !month || !day || !FULL_MONTH_NAMES[month]) return rawDate || '-';
  return `${parseInt(day, 10)} ${FULL_MONTH_NAMES[month]} ${year}`;
}

export function formatWibTime(rawTime: string): string {
  const s = String(rawTime || '').trim();
  if (!s || s === '-') return '-';
  const m = s.match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return s;
  return `${m[1].padStart(2, '0')}.${m[2]} WIB`;
}

function parseMinutesOfDay(rawTime: string): number | null {
  const m = String(rawTime || '').match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return null;
  const hh = parseInt(m[1], 10);
  const mm = parseInt(m[2], 10);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

function diffMinutes(startStr: string, endStr: string): number | null {
  const s = parseMinutesOfDay(startStr);
  const e = parseMinutesOfDay(endStr);
  if (s === null || e === null) return null;
  let diff = e - s;
  if (diff < 0) diff += 24 * 60;
  return diff;
}

export function parseRupiahToNumber(raw: string): number {
  const s = String(raw || '').toLowerCase().trim();
  if (!s || s === '-' || s === '0' || /nihil|tidak\s*ada|kosong/.test(s)) return 0;

  let multiplier = 1;
  if (/(?:^|[\s\d.,])(?:miliar|milyar|m)\b/.test(s)) multiplier = 1_000_000_000;
  else if (/(?:^|[\s\d.,])(?:juta|jt)\b/.test(s)) multiplier = 1_000_000;
  else if (/(?:^|[\s\d.,])(?:ribu|rb)\b/.test(s)) multiplier = 1_000;

  const withoutThousandDots = s.replace(/\.(?=\d{3}(?!\d))/g, '');
  const numMatch = withoutThousandDots.match(/(\d+(?:[.,]\d+)?)/);
  if (!numMatch) return 0;

  const val = parseFloat(numMatch[1].replace(',', '.'));
  return isNaN(val) ? 0 : Math.round(val * multiplier);
}

export function formatShortRupiah(amount: number): string {
  if (!amount || amount <= 0) return 'Rp 0';
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1).replace('.', ',').replace(/,0$/, '')} Miliar`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace('.', ',').replace(/,0$/, '')} Juta`;
  }
  if (amount >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)} Ribu`;
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[:._/()-]+/g, ' ').replace(/\s+/g, ' ').trim();
}

function pickCol(row: Record<string, string>, candidates: string[]): string {
  const entries = Object.entries(row).map(([k, v]) => ({
    norm: normalizeHeader(k),
    val: v.trim(),
  }));

  for (const cand of candidates) {
    const target = normalizeHeader(cand);
    const exact = entries.find((e) => e.norm === target && e.val !== '');
    if (exact) return exact.val;
  }

  for (const cand of candidates) {
    const target = normalizeHeader(cand);
    const partial = entries.find(
      (e) =>
        e.val !== '' &&
        new RegExp(`(?:^|\\s)${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:$|\\s)`).test(
          e.norm
        )
    );
    if (partial) return partial.val;
  }

  return '';
}

export function mapSheetRowToIncident(row: Record<string, string>, index: number): IncidentItem {
  const tanggal = pickCol(row, ['Tanggal Kejadian', 'Tanggal']);
  const { year, month } = extractDateParts(tanggal);
  const pukul = pickCol(row, ['Pukul', 'Waktu Kejadian', 'Jam']);

  const rawCause = pickCol(row, [
    'Dugaan penyebab kebakaran',
    'Dugaan Penyebab',
    'Penyebab Kebakaran',
    'Penyebab',
  ]);
  const aiCause = pickCol(row, ['Penyebab_Rapih']);

  const rawObject = pickCol(row, ['Objek yang terbakar', 'Objek Terbakar', 'Objek']) || '-';
  const aiObject = pickCol(row, ['Objek_Rapih']);

  const lokasiRaw = pickCol(row, ['Lokasi Kejadian', 'Alamat']) || '-';

  const admin = normalizeAdminHierarchy(
    pickCol(row, ['Provinsi']),
    pickCol(row, ['Kabupaten_Kota']),
    pickCol(row, ['Kecamatan']),
    pickCol(row, ['Desa_Kelurahan']),
    lokasiRaw
  );

  const rawKerugianText = pickCol(row, ['Taksiran Kerugian', 'Kerugian'])
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .trim();
  const parsedFromText = parseRupiahToNumber(rawKerugianText);
  const sheetNominal = parseInt(pickCol(row, ['Kerugian_Nominal']), 10);
  // Jika sheet masih menyimpan angka terpotong (misal 250 untuk "250jt"), pakai hasil parse teks yang benar
  const kerugianNominal =
    !isNaN(sheetNominal) && sheetNominal >= 0
      ? parsedFromText > sheetNominal && sheetNominal < 1000
        ? parsedFromText
        : sheetNominal
      : parsedFromText;

  const cleanKerugianText =
    kerugianNominal > 0
      ? formatShortRupiah(kerugianNominal)
      : !rawKerugianText ||
        /^[-–—0\s]+$/.test(rawKerugianText) ||
        /nihil|tidak\s*ada|kosong/i.test(rawKerugianText)
      ? 'Nihil'
      : rawKerugianText;

  const latNum = parseFloat(pickCol(row, ['Latitude']).replace(',', '.'));
  const lngNum = parseFloat(pickCol(row, ['Longitude']).replace(',', '.'));
  const hasCoords = !isNaN(latNum) && !isNaN(lngNum) && latNum !== 0 && lngNum !== 0;

  const sumberTitik = pickCol(row, ['Sumber_Titik']);
  let isInServiceArea = false;
  if (hasCoords && sumberTitik !== 'Luar Wilayah') {
    const dist = haversineKm(
      DASHBOARD_CONFIG.serviceArea.centerLat,
      DASHBOARD_CONFIG.serviceArea.centerLng,
      latNum,
      lngNum
    );
    isInServiceArea = dist <= DASHBOARD_CONFIG.serviceArea.maxRadiusKm;
  }

  const berangkat = pickCol(row, ['Berangkat', 'Jam Berangkat', 'Waktu Menuju TKP']);
  const tiba = pickCol(row, ['Tiba', 'Tiba di TKP', 'Waktu Tiba']);
  const awalPadam = pickCol(row, ['Awal Pemadaman']);
  const awalPendinginan = pickCol(row, ['Awal Pendinginan', 'Pendinginan']);
  const padam = pickCol(row, ['Padam', 'Api Padam', 'Waktu Padam']);
  const selesai = pickCol(row, ['Selesai', 'Kembali', 'Waktu Selesai']);

  const travelMins = diffMinutes(berangkat, tiba);
  const waktuKeTkpMenit =
    travelMins !== null && travelMins >= 1 && travelMins <= 120 ? travelMins : null;

  // Proses pemadaman aktif: dari Tiba di TKP sampai Awal Pendinginan (cadangan: Padam)
  const activeFireMins = diffMinutes(tiba, awalPendinginan || padam);
  const durasiPemadamanMenit =
    activeFireMins !== null && activeFireMins >= 1 && activeFireMins <= 720
      ? activeFireMins
      : null;

  let durasi = pickCol(row, ['Durasi', 'Lama Penanganan']);
  if (!durasi) {
    const opMins = diffMinutes(tiba || berangkat, selesai);
    if (opMins !== null && opMins > 0 && opMins <= 720) {
      durasi = `${opMins} menit`;
    }
  }

  const timelineParts = [
    berangkat ? `Berangkat ${formatWibTime(berangkat)}` : '',
    tiba ? `Tiba ${formatWibTime(tiba)}` : '',
    awalPadam ? `Mulai Padam ${formatWibTime(awalPadam)}` : '',
    awalPendinginan ? `Awal Pendinginan ${formatWibTime(awalPendinginan)}` : '',
    padam ? `Padam ${formatWibTime(padam)}` : '',
    selesai ? `Selesai ${formatWibTime(selesai)}` : '',
  ].filter(Boolean);

  const wilayahRingkas = [admin.desa, admin.kecamatan, admin.kabupaten]
    .filter(Boolean)
    .join(', ');

  return {
    id: `inc-${index}-${tanggal}`,
    hari: pickCol(row, ['Hari']),
    tanggal,
    tanggalFormatted: formatIndonesianDate(tanggal),
    tanggalSumber: pickCol(row, ['Tanggal_Sumber']) || 'Tanggal Kejadian',
    pukul,
    pukulFormatted: formatWibTime(pukul),
    year,
    month,
    lokasi: lokasiRaw,
    mapsUrl: pickCol(row, ['Google Maps', 'Link Google Maps']),
    provinsi: admin.provinsi,
    kabupaten: admin.kabupaten,
    kecamatan: admin.kecamatan,
    desa: admin.desa,
    wilayahRingkas,
    objek: rawObject,
    objekRapih: aiObject || normalizeObjectFallback(rawObject),
    status: pickCol(row, ['Status', 'Keterangan']) || 'Valid',
    penyebabRaw: rawCause || '-',
    penyebabRapih: aiCause || normalizeCauseFallback(rawCause),
    waktuKeTkpMenit,
    durasiPemadamanMenit,
    durasi: durasi || '-',
    unit: pickCol(row, ['Unit', 'Armada']) || '-',
    media: pickCol(row, ['Media Pemadam', 'Alat Pemadam', 'Air', 'APAR']) || '-',
    luas: pickCol(row, ['Luas Terbakar', 'Luas']) || '-',
    timeline: timelineParts.join(' → ') || '-',
    peleton: pickCol(row, ['Peleton', 'Regu']) || '-',
    jumlahPersonel: pickCol(row, ['Jumlah Personel', 'Personel']) || '-',
    unsurEksternal:
      pickCol(row, [
        'Petugas pelaksana eksternal',
        'Unsur Eksternal',
        'Unsur Bantuan',
        'Instansi Terkait',
        'Bantuan Instansi',
        'Pihak Terlibat',
        'Bantuan',
      ]) || '-',
    kerugianText: cleanKerugianText,
    kerugianNominal,
    hasKerugian: kerugianNominal > 0,
    lat: hasCoords ? latNum : null,
    lng: hasCoords ? lngNum : null,
    sumberTitik,
    isInServiceArea,
    lastSync: pickCol(row, ['Last_Sync']),
  };
}

export function filterIncidents(
  incidents: IncidentItem[],
  filters: IncidentFilterState
): IncidentItem[] {
  return incidents.filter((item) => {
    if (filters.year && item.year !== filters.year) return false;
    if (filters.month && item.month !== filters.month) return false;
    if (filters.province && item.provinsi !== filters.province) return false;
    if (filters.kabupaten && item.kabupaten !== filters.kabupaten) return false;
    if (filters.kecamatan && item.kecamatan !== filters.kecamatan) return false;
    if (filters.desa && item.desa !== filters.desa) return false;
    if (filters.cause && item.penyebabRapih !== filters.cause) return false;
    if (filters.object && item.objekRapih !== filters.object) return false;

    if (filters.lossMode === 'with_loss' && !item.hasKerugian) return false;
    if (filters.lossMode === 'no_loss' && item.hasKerugian) return false;

    return true;
  });
}