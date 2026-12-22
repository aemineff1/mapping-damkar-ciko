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

export type KerugianStatus = 'ok' | 'nihil' | 'unknown' | 'review';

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
  luas: string;
  /** Teks timeline dari sheet, sudah dibersihkan dari template kosong ("Waktu tiba : -"). */
  timeline: string;
  /** Jam berangkat menuju TKP (HH:mm) — kosong bila belum dicatat. */
  berangkatPukul: string;
  /** Jam tiba di lokasi (HH:mm) — kosong bila belum dicatat. */
  tibaPukul: string;
  /** Isi kolom Pelaksana apa adanya. */
  pelaksana: string;
  /** Jam awal pemadaman / awal pendinginan / selesai operasi (HH:mm) — kosong bila belum dicatat. */
  awalPemadamanPukul: string;
  awalPendinginanPukul: string;
  selesaiPukul: string;
  /** Menit dari tiba di lokasi sampai selesai operasi. */
  totalDiLokasiMenit: number | null;
  /** Pos/kantor tempat petugas berangkat (dinormalisasi dari Pelaksana), mis. "Kantor DPKP Bima". */
  posBerangkat: string;
  peleton: string;
  jumlahPersonel: string;
  unsurEksternal: string;
  kerugianText: string;
  /** Jumlah korban per kolom form. null = kolom kosong (belum dicatat); 0 = tertulis "-"/nihil. */
  korbanSelamat: number | null;
  korbanMeninggal: number | null;
  korbanLukaBakar: number | null;
  korbanLukaLain: number | null;
  /** Isian korban memuat lebih dari satu angka (mis. "2 dewasa 1 anak") → hitungan perlu dicek. */
  korbanAmbigu: boolean;
  /** Status isian kerugian: ok = tercatat, nihil = tidak ada, unknown = belum dicatat/tak terbaca, review = ambigu/rentang/≥ Rp 1 M. */
  kerugianStatus: KerugianStatus;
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