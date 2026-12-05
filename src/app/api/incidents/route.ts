import { NextRequest, NextResponse } from 'next/server';
import type { Incident, IncidentCoords } from '@/components/FireMap';

type CoordSource = NonNullable<IncidentCoords['source']>;

/**
 * Parser CSV standar RFC-4180 yang aman untuk sel multi-baris (Enter di dalam tanda kutip)
 * seperti daftar Petugas Pelaksana dari Google Forms / Google Sheets.
 */
function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentCell);
        currentCell = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentCell);
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentCell);
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += ch;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

function findHeaderIndex(
  normalizedHeaders: string[],
  patterns: RegExp[],
  fallbackIndex = -1
): number {
  for (const pattern of patterns) {
    const idx = normalizedHeaders.findIndex((h) => pattern.test(h));
    if (idx !== -1) return idx;
  }
  return fallbackIndex >= 0 && fallbackIndex < normalizedHeaders.length ? fallbackIndex : -1;
}

function cellValue(row: string[], index: number, defaultVal = '-'): string {
  if (index < 0 || index >= row.length) return defaultVal;
  const val = (row[index] ?? '').trim();
  return val || defaultVal;
}

function normalizeCoordSource(raw: string): CoordSource {
  const s = raw.trim().toLowerCase();
  if (s === 'koordinat') return 'Koordinat';
  if (s === 'plus code') return 'Plus Code';
  if (s === 'perkiraan alamat') return 'Perkiraan Alamat';
  return 'Pin Maps';
}

function toTitleCaseId(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\bKab\.\s*/g, 'Kab. ');
}

function normalizeAdminFields(raw: {
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  wilayahLegacy: string;
}): {
  desaKelurahan: string;
  kecamatan: string;
  kabupatenKota: string;
  provinsi: string;
} {
  const cleanPart = (val: string) => {
    const s = val
      .replace(/\s+/g, ' ')
      .replace(/\s+(?:Provinsi|Prov\.?|Jawa\s+Barat|Jabar|Jawa\s+Tengah|Jateng|Jawa\s+Timur|Jatim)$/i, '')
      .trim();
    if (!s || s === '-' || /^luar\s+wilayah$/i.test(s) || /^tanpa\s+koordinat$/i.test(s)) {
      return '';
    }
    if (s.toLowerCase() === 'api') return 'Harjamukti';
    return toTitleCaseId(s);
  };

  const desaKelurahan = cleanPart(raw.desa);
  let rawKec = raw.kecamatan || raw.wilayahLegacy || '';
  let kabupatenKota = cleanPart(raw.kabupaten);
  const provinsi = cleanPart(raw.provinsi);

  // Pisahkan format legacy "Mundu (Kab. Cirebon)" jika kolom terpisah masih kosong
  const parenMatch = rawKec.match(/\(([^)]+)\)/);
  if (parenMatch) {
    if (!kabupatenKota) {
      kabupatenKota = cleanPart(parenMatch[1]);
    }
    rawKec = rawKec.replace(/\([^)]+\)/g, '').trim();
  }

  const kecamatan = cleanPart(rawKec);

  return {
    desaKelurahan,
    kecamatan,
    kabupatenKota,
    provinsi,
  };
}

function parseValidIndonesiaCoords(
  rawLat: string,
  rawLng: string,
  meta: {
    desaKelurahan: string;
    kecamatan: string;
    kabupatenKota: string;
    provinsi: string;
    source: string;
  }
): IncidentCoords | null {
  const lat = parseFloat(rawLat.replace(',', '.'));
  const lng = parseFloat(rawLng.replace(',', '.'));

  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  if (lat < -11.5 || lat > 6.5 || lng < 94.5 || lng > 141.5) return null;

  return {
    lat,
    lng,
    desaKelurahan: meta.desaKelurahan || undefined,
    kecamatan: meta.kecamatan || meta.kabupatenKota || 'Kota Cirebon',
    kabupatenKota: meta.kabupatenKota || undefined,
    provinsi: meta.provinsi || undefined,
    source: normalizeCoordSource(meta.source),
  };
}

function categorizeCause(raw: string): string {
  const s = raw.toLowerCase().trim();
  if (!s || s === '-' || s.includes('belum') || s.includes('tidak diketahui') || s.includes('lidik')) {
    return 'Belum Diketahui';
  }
  if (/(korslet|konslet|listrik|kabel|mcb|panel|stop\s*kontak|instalasi|trafo)/i.test(s)) {
    return 'Korsleting Listrik';
  }
  if (/(sampah|ilalang|rumput|lahan|kebun|bakaran|bakar)/i.test(s)) {
    return 'Membakar Sampah / Lahan';
  }
  if (/(gas|lpg|elpiji|kompor|regulator|tabung|memasak|masak|dapur)/i.test(s)) {
    return 'Kebocoran Gas / Kompor';
  }
  if (/(rokok|puntung|lilin|obat\s*nyamuk|petasan|kembang\s*api|las|percikan)/i.test(s)) {
    return 'Kelalaian / Api Terbuka';
  }
  if (/(petir|alam|cuaca|panas)/i.test(s)) {
    return 'Faktor Alam / Petir';
  }
  if (/(bbm|bensin|solar|mesin|overheat|kendaraan|aki)/i.test(s)) {
    return 'Mesin / Bahan Bakar';
  }
  return 'Lainnya';
}

function categorizeObject(raw: string): string {
  const s = raw.toLowerCase().trim();
  if (!s || s === '-') return 'Lainnya';
  if (/(rumah|hunian|kontrakan|kos|kost|asrama|dapur|kamar)/i.test(s)) {
    return 'Rumah / Hunian';
  }
  if (/(toko|ruko|warung|kios|gudang|pabrik|usaha|produksi|bengkel|kantor|hotel|mall|pasar)/i.test(s)) {
    return 'Tempat Usaha / Gudang';
  }
  if (/(lahan|ilalang|rumput|kebun|sampah|pohon|hutan|pekarangan|lapangan)/i.test(s)) {
    return 'Lahan / Sampah / Pohon';
  }
  if (/(listrik|kabel|tiang|trafo|gardu|panel|mcb|kwh)/i.test(s)) {
    return 'Instalasi Listrik / Kabel';
  }
  if (/(mobil|motor|truk|angkot|kendaraan|bus|pick\s*up)/i.test(s)) {
    return 'Kendaraan';
  }
  if (/(sekolah|masjid|mushola|gereja|kampus|puskesmas|rumah\s*sakit|pos|fasum)/i.test(s)) {
    return 'Fasilitas Umum / Sosial';
  }
  return 'Lainnya';
}

export async function GET(request: NextRequest) {
  const csvUrl =
    process.env.GOOGLE_SHEET_CSV_URL ||
    process.env.SHEET_CSV_URL ||
    process.env.NEXT_PUBLIC_SHEET_CSV_URL;

  if (!csvUrl) {
    return NextResponse.json(
      {
        error: 'Environment variable GOOGLE_SHEET_CSV_URL belum diatur di .env.local',
        data: [],
        incidents: [],
        total: 0,
        mapped: 0,
      },
      { status: 500 }
    );
  }

  try {
    const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';
    const targetUrl = forceRefresh
      ? `${csvUrl}${csvUrl.includes('?') ? '&' : '?'}t=${Date.now()}`
      : csvUrl;

    const res = await fetch(targetUrl, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache',
      },
    });

    if (!res.ok) {
      throw new Error(`Gagal mengambil CSV Google Sheet (HTTP ${res.status})`);
    }

    const csvText = await res.text();
    const rows = parseCsvRows(csvText);

    if (rows.length < 2) {
      return NextResponse.json({ data: [], incidents: [], total: 0, mapped: 0 });
    }

    const headers = rows[0].map((h) => h.trim().toLowerCase());

    const idx = {
      hari: findHeaderIndex(headers, [/^hari\b/]),
      tanggal: findHeaderIndex(headers, [/tanggal/]),
      waktu: findHeaderIndex(headers, [/waktu\s*(terima|kejadian|lapor)?/, /^jam\b/]),
      lokasi: findHeaderIndex(headers, [
        /lokasi\s*kejadian/,
        /\btkp\b/,
        /^(?!.*(pelapor|ktp|domisili)).*(lokasi|alamat)/,
      ]),
      mapsLink: findHeaderIndex(headers, [/google\s*maps/, /titik\s*lokasi/]),
      objek: findHeaderIndex(headers, [/objek\s*(yang\s*)?terbakar/, /jenis\s*objek/]),
      validasi: findHeaderIndex(headers, [/status\s*validasi/, /validasi/]),
      unit: findHeaderIndex(headers, [/\bunit\b/, /armada/]),
      media: findHeaderIndex(headers, [/media\s*pemadam/, /penggunaan\s*air/]),
      peleton: findHeaderIndex(headers, [/peleton/, /regu/]),
      danton: findHeaderIndex(headers, [/^danton\b/]),
      wadanton: findHeaderIndex(headers, [/wadanton/]),
      jumlahPersonel: findHeaderIndex(headers, [/jumlah\s*personel/]),
      petugas: findHeaderIndex(headers, [/petugas\s*pelaksana/, /nama\s*personel/]),
      eksternal: findHeaderIndex(headers, [/eksternal/, /bantuan/]),
      waktuMenuju: findHeaderIndex(headers, [/menuju/, /berangkat/]),
      waktuTiba: findHeaderIndex(headers, [/tiba/]),
      awalPemadaman: findHeaderIndex(headers, [/awal\s*pemadaman/]),
      awalPendinginan: findHeaderIndex(headers, [/awal\s*pendinginan/]),
      selesaiOperasi: findHeaderIndex(headers, [/selesai/]),
      luasArea: findHeaderIndex(headers, [/luas/]),
      penyebab: findHeaderIndex(headers, [/dugaan\s*penyebab/, /penyebab/]),
      kerugian: findHeaderIndex(headers, [/kerugian/]),
      asetSelamat: findHeaderIndex(headers, [/aset\s*(yang\s*)?selamat/, /terselamatkan/]),
      korbanSelamat: findHeaderIndex(headers, [/korban\s*selamat/]),
      korbanMeninggal: findHeaderIndex(headers, [/meninggal/]),
      korbanLukaBakar: findHeaderIndex(headers, [/luka\s*bakar/]),
      korbanLainnya: findHeaderIndex(headers, [/luka\s*lain/, /korban\s*lain/]),
      durasi: findHeaderIndex(headers, [/durasi/, /waktu\s*tanggap/]),

      // Kolom tambahan hasil Apps Script
      lat: findHeaderIndex(headers, [/^latitude$/]),
      lng: findHeaderIndex(headers, [/^longitude$/]),
      desa: findHeaderIndex(headers, [/^desa_kelurahan$/]),
      kecamatan: findHeaderIndex(headers, [/^kecamatan$/]),
      kabupaten: findHeaderIndex(headers, [/^kabupaten_kota$/]),
      provinsi: findHeaderIndex(headers, [/^provinsi$/]),
      wilayahLegacy: findHeaderIndex(headers, [/^wilayah_koordinat$/]),
      sumberTitik: findHeaderIndex(headers, [/^sumber_titik$/]),
    };

    const incidents: Incident[] = [];

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || row.every((c) => c.trim() === '')) continue;

      const rawLat = cellValue(row, idx.lat, '');
      const rawLng = cellValue(row, idx.lng, '');
      const sumberTitik = cellValue(row, idx.sumberTitik, 'Pin Maps');

      const admin = normalizeAdminFields({
        desa: cellValue(row, idx.desa, ''),
        kecamatan: cellValue(row, idx.kecamatan, ''),
        kabupaten: cellValue(row, idx.kabupaten, ''),
        provinsi: cellValue(row, idx.provinsi, ''),
        wilayahLegacy: cellValue(row, idx.wilayahLegacy, ''),
      });

      const coords = parseValidIndonesiaCoords(rawLat, rawLng, {
        ...admin,
        source: sumberTitik,
      });

      const objekTerbakar = cellValue(row, idx.objek, 'Objek Tidak Disebutkan');
      const dugaanPenyebab = cellValue(row, idx.penyebab, 'Belum Diketahui');

      incidents.push({
        id: r,
        tanggal: cellValue(row, idx.tanggal, '-'),
        waktu: cellValue(row, idx.waktu, '-'),
        hari: cellValue(row, idx.hari, '-'),
        lokasi: cellValue(row, idx.lokasi, '-'),
        desaKelurahan: admin.desaKelurahan,
        kecamatan: admin.kecamatan,
        kabupatenKota: admin.kabupatenKota,
        provinsi: admin.provinsi,
        mapsLink: cellValue(row, idx.mapsLink, '-'),
        coords,
        objekTerbakar,
        kategoriObjek: categorizeObject(objekTerbakar),
        statusValidasi: cellValue(row, idx.validasi, 'Valid'),
        unit: cellValue(row, idx.unit, '-'),
        mediaPemadam: cellValue(row, idx.media, '-'),
        peleton: cellValue(row, idx.peleton, '-'),
        danton: cellValue(row, idx.danton, '-'),
        wadanton: cellValue(row, idx.wadanton, '-'),
        jumlahPersonel: cellValue(row, idx.jumlahPersonel, '-'),
        petugas: cellValue(row, idx.petugas, '-'),
        eksternal: cellValue(row, idx.eksternal, '-'),
        waktuMenuju: cellValue(row, idx.waktuMenuju, '-'),
        waktuTiba: cellValue(row, idx.waktuTiba, '-'),
        awalPemadaman: cellValue(row, idx.awalPemadaman, '-'),
        awalPendinginan: cellValue(row, idx.awalPendinginan, '-'),
        selesaiOperasi: cellValue(row, idx.selesaiOperasi, '-'),
        luasArea: cellValue(row, idx.luasArea, '-'),
        dugaanPenyebab,
        kategoriPenyebab: categorizeCause(dugaanPenyebab),
        kerugian: cellValue(row, idx.kerugian, '-'),
        asetSelamat: cellValue(row, idx.asetSelamat, '-'),
        korbanSelamat: cellValue(row, idx.korbanSelamat, '-'),
        korbanMeninggal: cellValue(row, idx.korbanMeninggal, '-'),
        korbanLukaBakar: cellValue(row, idx.korbanLukaBakar, '-'),
        korbanLainnya: cellValue(row, idx.korbanLainnya, '-'),
        durasi: cellValue(row, idx.durasi, '-'),
      });
    }

    const mappedCount = incidents.filter((item) => item.coords !== null).length;

    return NextResponse.json({
      data: incidents,
      incidents,
      total: incidents.length,
      mapped: mappedCount,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Terjadi kesalahan membaca data';
    return NextResponse.json(
      { error: message, data: [], incidents: [], total: 0, mapped: 0 },
      { status: 500 }
    );
  }
}