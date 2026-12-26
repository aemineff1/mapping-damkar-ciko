import type { IncidentItem, KerugianStatus } from './types';
import type { AppLang } from './i18n';

const MONTH_NAME_MAP: Record<string, string> = {
  jan: '01',
  januari: '01',
  january: '01',
  feb: '02',
  februari: '02',
  february: '02',
  mar: '03',
  maret: '03',
  march: '03',
  apr: '04',
  april: '04',
  mei: '05',
  may: '05',
  jun: '06',
  juni: '06',
  june: '06',
  jul: '07',
  juli: '07',
  july: '07',
  agu: '08',
  ags: '08',
  agustus: '08',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  okt: '10',
  oktober: '10',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  des: '12',
  desember: '12',
  dec: '12',
  december: '12',
};

const pad2 = (n: number | string) => String(n).padStart(2, '0');

/** Merapikan spasi/enter di dalam sel agar satu kejadian selalu tepat satu baris di Excel. */
function cleanText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

/** Menyeragamkan tanggal dari berbagai format (ISO, DD/MM/YYYY, "17 Nov 2026") menjadi YYYY-MM-DD. */
function normalizeDateIso(item: IncidentItem): string {
  const candidates = [item.tanggal, item.tanggalFormatted];

  for (const raw of candidates) {
    const s = cleanText(raw);
    if (!s || s === '-') continue;

    // 1. YYYY-MM-DD atau YYYY/MM/DD
    const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (isoMatch) {
      return `${isoMatch[1]}-${pad2(isoMatch[2])}-${pad2(isoMatch[3])}`;
    }

    // 2. DD/MM/YYYY atau DD-MM-YYYY
    const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      return `${dmyMatch[3]}-${pad2(dmyMatch[2])}-${pad2(dmyMatch[1])}`;
    }

    // 3. "17 Nov 2026" atau "17 November 2026"
    const textMatch = s.match(/^(\d{1,2})\s+([A-Za-z]+)\.?\s+(\d{4})/);
    if (textMatch) {
      const mm = MONTH_NAME_MAP[textMatch[2].toLowerCase()];
      if (mm) {
        return `${textMatch[3]}-${mm}-${pad2(textMatch[1])}`;
      }
    }
  }

  return cleanText(item.tanggal || item.tanggalFormatted);
}

/** Menyeragamkan pukul menjadi HH:mm (24 jam). */
function normalizeTime(item: IncidentItem): string {
  const candidates = [item.pukul, item.pukulFormatted];
  for (const raw of candidates) {
    const s = cleanText(raw).replace(/\./g, ':');
    const match = s.match(/(\d{1,2}):(\d{2})/);
    if (match) {
      const hh = Number(match[1]);
      const mm = Number(match[2]);
      if (hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
        return `${pad2(hh)}:${pad2(mm)}`;
      }
    }
  }
  return '';
}

function formatLossStatusLabel(status: KerugianStatus, isEn: boolean): string {
  if (isEn) {
    switch (status) {
      case 'ok':
        return 'Recorded';
      case 'nihil':
        return 'None';
      case 'review':
        return 'Needs review';
      default:
        return 'Not recorded';
    }
  }
  switch (status) {
    case 'ok':
      return 'Tercatat';
    case 'nihil':
      return 'Nihil';
    case 'review':
      return 'Perlu dicek';
    default:
      return 'Belum dicatat';
  }
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = cleanText(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildTimestamp(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}_${pad2(now.getHours())}${pad2(now.getMinutes())}`;
}

export function exportIncidentsCsv(items: IncidentItem[], lang: AppLang = 'id'): void {
  if (typeof window === 'undefined' || items.length === 0) return;

  const isEn = lang === 'en';
  const headers = isEn
    ? [
        'Date (YYYY-MM-DD)',
        'Time (WIB)',
        'Object',
        'Object Category',
        'Suspected Cause',
        'Location',
        'Province',
        'City/Regency',
        'District',
        'Village',
        'Response Time (min)',
        'SPM <= 15 min',
        'Extinguishing Duration',
        'Burned Area',
        'Estimated Loss (IDR)',
        'Loss Status',
        'Fatalities',
        'Burn Injuries',
        'Other Injuries',
        'Survived',
        'Unit',
        'Platoon',
        'Personnel',
        'Latitude',
        'Longitude',
        'Coordinate Source',
        'Date Source',
      ]
    : [
        'Tanggal (YYYY-MM-DD)',
        'Pukul (WIB)',
        'Objek',
        'Kategori Objek',
        'Dugaan Penyebab',
        'Lokasi',
        'Provinsi',
        'Kota/Kab',
        'Kecamatan',
        'Kel/Desa',
        'Waktu ke TKP (mnt)',
        'Status SPM (<= 15 mnt)',
        'Durasi Pemadaman',
        'Luas Area',
        'Taksiran Kerugian (Rp)',
        'Status Kerugian',
        'Korban Meninggal',
        'Luka Bakar',
        'Luka Lain',
        'Korban Selamat',
        'Unit/Armada',
        'Peleton',
        'Jumlah Personel',
        'Latitude',
        'Longitude',
        'Sumber Titik',
        'Sumber Tanggal',
      ];

  // Normalisasi + urutkan terbaru ke terlama supaya file ekspor langsung rapi & konsisten.
  const prepared = items
    .map((item) => ({
      item,
      dateIso: normalizeDateIso(item),
      timeFmt: normalizeTime(item),
    }))
    .sort((a, b) => {
      const keyA = `${a.dateIso} ${a.timeFmt}`;
      const keyB = `${b.dateIso} ${b.timeFmt}`;
      return keyB.localeCompare(keyA);
    });

  const rows = prepared.map(({ item, dateIso, timeFmt }) => {
    const spmStatus =
      item.waktuKeTkpMenit === null
        ? ''
        : item.waktuKeTkpMenit <= 15
          ? isEn
            ? 'Compliant'
            : 'Memenuhi'
          : isEn
            ? 'Exceeded'
            : 'Melebihi';

    return [
      dateIso,
      timeFmt,
      item.objek,
      item.objekRapih,
      item.penyebabRapih,
      item.lokasi,
      item.provinsi,
      item.kabupaten,
      item.kecamatan,
      item.desa,
      item.waktuKeTkpMenit,
      spmStatus,
      item.durasi,
      item.luas,
      item.hasKerugian ? item.kerugianNominal : '',
      formatLossStatusLabel(item.kerugianStatus, isEn),
      item.korbanMeninggal,
      item.korbanLukaBakar,
      item.korbanLukaLain,
      item.korbanSelamat,
      item.unit,
      item.peleton,
      item.jumlahPersonel,
      item.lat,
      item.lng,
      item.sumberTitik,
      item.tanggalSumber,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvContent = `\uFEFF${headers.map(escapeCsvCell).join(',')}\r\n${rows.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `laporan-kebakaran-dpkp-${buildTimestamp()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
