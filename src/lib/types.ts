export const CAUSE_OPTIONS = [
  'Korsleting Listrik',
  'Kelalaian Manusia',
  'Kebocoran Gas',
  'Pembakaran Sampah/Lahan',
  'Alam/Cuaca',
  'Belum Diketahui',
  'Lainnya',
] as const;

export const OBJECT_OPTIONS = [
  'Rumah Tinggal',
  'Lahan / Ilalang / Sampah',
  'Tempat Usaha / Ruko / Gudang',
  'Kendaraan',
  'Kabel / Tiang Listrik / Trafo',
  'Fasilitas Umum / Sekolah / Kantor',
  'Lainnya',
] as const;

export type CauseCategory = (typeof CAUSE_OPTIONS)[number];
export type ObjectCategory = (typeof OBJECT_OPTIONS)[number];

export interface IncidentItem {
  id: string;
  hari: string;
  tanggal: string;
  tanggalFormatted: string;
  tanggalSumber: string;
  pukul: string;
  pukulFormatted: string;
  year: string;
  month: string;
  lokasi: string;
  mapsUrl: string;
  provinsi: string;
  kabupaten: string;
  kecamatan: string;
  desa: string;
  wilayahRingkas: string;
  objek: string;
  objekRapih: ObjectCategory | string;
  status: string;
  penyebabRaw: string;
  penyebabRapih: CauseCategory | string;
  waktuKeTkpMenit: number | null;
  durasiPemadamanMenit: number | null;
  durasi: string;
  unit: string;
  media: string;
  luas: string;
  timeline: string;
  peleton: string;
  jumlahPersonel: string;
  unsurEksternal: string;
  kerugianText: string;
  kerugianNominal: number;
  hasKerugian: boolean;
  lat: number | null;
  lng: number | null;
  sumberTitik: string;
  isInServiceArea: boolean;
  lastSync: string;
}

export interface IncidentFilterState {
  year: string;
  month: string;
  province: string;
  kabupaten: string;
  kecamatan: string;
  desa: string;
  cause: string;
  object: string;
  lossMode: 'all' | 'with_loss' | 'no_loss';
}