'use client';

import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Flame,
  Clock,
  Truck,
  Users,
  ShieldAlert,
  ExternalLink,
  Filter,
  TrendingUp,
  MapPin,
  RotateCcw,
  Calendar,
  Sparkles,
  Layers,
  Search,
  ZoomIn,
} from 'lucide-react';

const CIREBON_CENTER: [number, number] = [-6.732023, 108.552316];

const fullFireIcon = L.divIcon({
  className: 'custom-fire-marker',
  html: `<div style="
    background-color: #ef4444;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    border: 2.5px solid #ffffff;
    box-shadow: 0 0 10px rgba(239, 68, 68, 0.85);
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-weight: bold;
    font-size: 13px;
  ">🔥</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

function createClusterIcon(count: number, heatmapMode: boolean) {
  const size = count >= 25 ? 42 : count >= 10 ? 36 : 30;
  const bg = heatmapMode
    ? 'rgba(15, 23, 42, 0.72)'
    : count >= 20
    ? '#dc2626'
    : count >= 8
    ? '#ea580c'
    : '#ef4444';
  const border = heatmapMode ? '2px solid rgba(254, 240, 138, 0.9)' : '2.5px solid #ffffff';

  return L.divIcon({
    className: 'custom-cluster-marker',
    html: `<div style="
      background-color: ${bg};
      width: ${size}px;
      height: ${size}px;
      border-radius: 50%;
      border: ${border};
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.65);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
      font-weight: 800;
      font-size: ${count >= 100 ? 11 : 12}px;
      backdrop-filter: blur(2px);
    ">${count}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export interface IncidentCoords {
  lat: number;
  lng: number;
  desaKelurahan?: string;
  kecamatan: string;
  kabupatenKota?: string;
  provinsi?: string;
  source?: 'Pin Maps' | 'Koordinat' | 'Plus Code' | 'Perkiraan Alamat';
}

export interface Incident {
  id: number;
  tanggal: string;
  waktu: string;
  hari: string;
  lokasi: string;
  desaKelurahan?: string;
  kecamatan: string;
  kabupatenKota?: string;
  provinsi?: string;
  mapsLink: string;
  coords: IncidentCoords | null;
  objekTerbakar: string;
  kategoriObjek?: string;
  statusValidasi: string;
  unit: string;
  mediaPemadam: string;
  peleton: string;
  danton: string;
  wadanton: string;
  jumlahPersonel: string;
  petugas?: string;
  eksternal: string;
  waktuMenuju: string;
  waktuTiba: string;
  awalPemadaman: string;
  awalPendinginan: string;
  selesaiOperasi: string;
  luasArea: string;
  dugaanPenyebab: string;
  kategoriPenyebab?: string;
  kerugian: string;
  asetSelamat: string;
  korbanSelamat: string;
  korbanMeninggal: string;
  korbanLukaBakar: string;
  korbanLainnya: string;
  durasi: string;
}

type LossFilterOption =
  | 'ALL'
  | 'LT_10M'
  | 'GTE_10M'
  | 'GTE_50M'
  | 'GTE_100M'
  | 'GTE_500M'
  | 'UNKNOWN';

type PinFilterOption = 'ALL' | 'MAPPED' | 'UNMAPPED';

interface EnrichedRow {
  item: Incident;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  displayArea: string;
  yearKey: string | null;
  monthNum: string | null;
  monthYearKey: string | null;
  causeCat: string;
  objectCat: string;
  lossVal: number | null;
}

interface MapCluster {
  id: string;
  lat: number;
  lng: number;
  items: EnrichedRow[];
}

interface FlyTarget {
  lat: number;
  lng: number;
  zoom: number;
  seq: number;
}

interface BoundsTarget {
  points: [number, number][];
  seq: number;
}

interface HeatOptions {
  radius?: number;
  blur?: number;
  maxZoom?: number;
  max?: number;
  minOpacity?: number;
  gradient?: Record<number, string>;
}

interface HeatLayerInstance {
  addTo: (m: L.Map) => HeatLayerInstance;
  setOptions: (opts: HeatOptions) => HeatLayerInstance;
  remove: () => void;
}

const HEAT_GRADIENT: Record<number, string> = {
  0.12: '#38bdf8',
  0.32: '#22c55e',
  0.55: '#facc15',
  0.76: '#f97316',
  0.92: '#ef4444',
  1.0: '#fef08a',
};

function getDynamicHeatOptions(zoom: number): HeatOptions {
  if (zoom <= 11) {
    return { radius: 38, blur: 25, maxZoom: zoom, max: 5.0, minOpacity: 0.35, gradient: HEAT_GRADIENT };
  }
  if (zoom === 12) {
    return { radius: 34, blur: 22, maxZoom: 12, max: 3.8, minOpacity: 0.35, gradient: HEAT_GRADIENT };
  }
  if (zoom === 13) {
    return { radius: 28, blur: 18, maxZoom: 13, max: 2.8, minOpacity: 0.35, gradient: HEAT_GRADIENT };
  }
  if (zoom === 14) {
    return { radius: 24, blur: 16, maxZoom: 14, max: 1.8, minOpacity: 0.38, gradient: HEAT_GRADIENT };
  }
  return { radius: 20, blur: 14, maxZoom: 15, max: 1.1, minOpacity: 0.4, gradient: HEAT_GRADIENT };
}

const HARI_TO_DAY_INDEX: Record<string, number> = {
  minggu: 0,
  ahad: 0,
  senin: 1,
  selasa: 2,
  rabu: 3,
  kamis: 4,
  jumat: 5,
  sabtu: 6,
};

const MONTH_NAMES_ID: Record<string, string> = {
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
};

function toTitleCaseId(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\bKab\.\s*/g, 'Kab. ');
}

function cleanAdminPart(raw?: string): string {
  if (!raw) return '';
  const s = raw.replace(/\s+/g, ' ').trim();
  if (!s || s === '-' || s.toLowerCase() === 'tanpa koordinat') return '';
  if (s.toLowerCase() === 'api') return 'Harjamukti';
  return toTitleCaseId(s);
}

function parseHierarchyFromIncident(item: Incident): {
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  displayArea: string;
} {
  const desa = cleanAdminPart(item.desaKelurahan || item.coords?.desaKelurahan);
  let rawKec = (item.kecamatan || item.coords?.kecamatan || '').trim();
  let kabupaten = cleanAdminPart(item.kabupatenKota || item.coords?.kabupatenKota);
  const provinsi = cleanAdminPart(item.provinsi || item.coords?.provinsi);

  // Kompatibel mundur jika format lama masih "Mundu (Kab. Cirebon)"
  const parenKab = rawKec.match(/\(([^)]+)\)/);
  if (parenKab) {
    if (!kabupaten) {
      kabupaten = cleanAdminPart(parenKab[1]);
    }
    rawKec = rawKec.replace(/\([^)]+\)/g, '').trim();
  }

  const kecamatan = cleanAdminPart(rawKec);

  let displayArea = 'Tanpa Koordinat';
  if (desa && kecamatan) {
    displayArea = `${desa}, ${kecamatan}`;
  } else if (kecamatan) {
    displayArea =
      kabupaten && kabupaten !== 'Kota Cirebon' ? `${kecamatan} (${kabupaten})` : kecamatan;
  } else if (kabupaten) {
    displayArea = kabupaten;
  }

  return { desa, kecamatan, kabupaten, provinsi, displayArea };
}

function buildValidDate(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (
    isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

function parseIncidentDate(raw: string, hariRaw = ''): Date | null {
  if (!raw || raw === '-') return null;
  const s = raw.trim();

  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return buildValidDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  const slash = s.match(/^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})/);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const y = Number(slash[3]);

    const candMD = buildValidDate(y, a, b);
    const candDM = buildValidDate(y, b, a);
    const hariClean = hariRaw.toLowerCase().replace(/[^a-z]/g, '');
    const targetDay = HARI_TO_DAY_INDEX[hariClean];

    if (candMD && candDM && targetDay !== undefined) {
      if (candMD.getDay() === targetDay) return candMD;
      if (candDM.getDay() === targetDay) return candDM;
    }

    return candMD || candDM;
  }

  const fallback = new Date(s);
  return isNaN(fallback.getTime()) ? null : fallback;
}

function toMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthShort(key: string): string {
  const [y, m] = key.split('-').map(Number);
  if (!y || !m) return key;
  return new Date(y, m - 1, 1).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' });
}

function parseLossAmount(raw: string): number | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s || s === '-') return null;

  const lower = s.toLowerCase();
  if (
    lower.includes('belum') ||
    lower.includes('tidak di ketahui') ||
    lower.includes('tidak diketahui')
  ) {
    return null;
  }
  if (lower.includes('nihil')) {
    return 0;
  }

  const cleaned = lower
    .replace(/rp\.?/g, '')
    .replace(/,[0\-]{1,2}(?!\d)/g, '')
    .trim();

  const mult = /(?:miliar|\bm\b|(?<=\d)m\b)/.test(cleaned)
    ? 1_000_000_000
    : /(?:juta|jt)/.test(cleaned)
    ? 1_000_000
    : /(?:ribu|rb)/.test(cleaned)
    ? 1_000
    : 1;

  const numMatch = cleaned.match(/(\d[\d.,]*)/);
  if (!numMatch) return null;

  let numStr = numMatch[1].replace(/[.,]+$/, '');
  if (/^\d+(?:\.\d{3})+$/.test(numStr)) {
    numStr = numStr.replace(/\./g, '');
  } else if (/^\d+(?:,\d{3})+$/.test(numStr)) {
    numStr = numStr.replace(/,/g, '');
  } else {
    numStr = numStr.replace(',', '.');
  }

  const base = parseFloat(numStr);
  if (isNaN(base)) return null;
  return mult > 1 && base >= 1_000_000 ? base : base * mult;
}

function formatRupiahShort(amount: number): string {
  if (amount <= 0) return 'Rp 0';
  if (amount >= 1_000_000_000) return `Rp ${(amount / 1_000_000_000).toFixed(1)}M`;
  if (amount >= 1_000_000) return `Rp ${(amount / 1_000_000).toFixed(1)}jt`;
  if (amount >= 1_000) return `Rp ${Math.round(amount / 1_000)}rb`;
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

function topEntry(map: Map<string, number>): { label: string; count: number } {
  let label = '-';
  let count = 0;
  map.forEach((c, k) => {
    if (c > count) {
      count = c;
      label = k;
    }
  });
  return { label, count };
}

function buildClusters(rows: EnrichedRow[], zoom: number): MapCluster[] {
  const degThreshold =
    zoom >= 15
      ? 0.00018
      : (46 * 1.40625) / Math.pow(2, zoom);

  const clusters: { latSum: number; lngSum: number; lat: number; lng: number; items: EnrichedRow[] }[] = [];

  for (const row of rows) {
    const c = row.item.coords;
    if (!c) continue;

    let matched = null;
    let bestDist = Infinity;

    for (const cl of clusters) {
      const dLat = cl.lat - c.lat;
      const dLng = cl.lng - c.lng;
      const dist = Math.sqrt(dLat * dLat + dLng * dLng);
      if (dist <= degThreshold && dist < bestDist) {
        bestDist = dist;
        matched = cl;
      }
    }

    if (matched) {
      matched.items.push(row);
      matched.latSum += c.lat;
      matched.lngSum += c.lng;
      matched.lat = matched.latSum / matched.items.length;
      matched.lng = matched.lngSum / matched.items.length;
    } else {
      clusters.push({
        latSum: c.lat,
        lngSum: c.lng,
        lat: c.lat,
        lng: c.lng,
        items: [row],
      });
    }
  }

  return clusters.map((cl, idx) => ({
    id: `cl-${zoom}-${idx}-${cl.items[0].item.id}`,
    lat: cl.lat,
    lng: cl.lng,
    items: cl.items,
  }));
}

function MapController({
  flyTarget,
  boundsTarget,
  onZoomChange,
}: {
  flyTarget: FlyTarget | null;
  boundsTarget: BoundsTarget | null;
  onZoomChange: (zoom: number) => void;
}) {
  const map = useMap();

  useMapEvents({
    zoomend: () => onZoomChange(map.getZoom()),
  });

  useEffect(() => {
    onZoomChange(map.getZoom());
  }, [map, onZoomChange]);

  useEffect(() => {
    if (flyTarget) {
      map.flyTo([flyTarget.lat, flyTarget.lng], flyTarget.zoom, { duration: 0.9 });
    }
  }, [flyTarget, map]);

  useEffect(() => {
    if (!boundsTarget || boundsTarget.points.length === 0) return;
    if (boundsTarget.points.length === 1) {
      map.flyTo(boundsTarget.points[0], 15, { duration: 0.9 });
    } else {
      const bounds = L.latLngBounds(boundsTarget.points);
      map.flyToBounds(bounds, { padding: [50, 50], maxZoom: 15, duration: 0.9 });
    }
  }, [boundsTarget, map]);

  return null;
}

function HeatmapLayer({
  points,
  enabled,
}: {
  points: [number, number, number][];
  enabled: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    if (!enabled || points.length === 0) return;

    let layer: HeatLayerInstance | null = null;
    let active = true;

    const handleZoom = () => {
      if (layer && typeof layer.setOptions === 'function') {
        layer.setOptions(getDynamicHeatOptions(map.getZoom()));
      }
    };

    (async () => {
      (window as unknown as { L?: typeof L }).L = L;
      await import('leaflet.heat');
      if (!active) return;

      const heatFactory = (
        L as unknown as {
          heatLayer?: (
            latlngs: [number, number, number][],
            options?: HeatOptions
          ) => HeatLayerInstance;
        }
      ).heatLayer;

      if (heatFactory) {
        layer = heatFactory(points, getDynamicHeatOptions(map.getZoom())).addTo(map);
        map.on('zoomend', handleZoom);
      }
    })();

    return () => {
      active = false;
      map.off('zoomend', handleZoom);
      if (layer) layer.remove();
    };
  }, [map, points, enabled]);

  return null;
}

export default function FireMap({ incidents }: { incidents: Incident[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [flyTarget, setFlyTarget] = useState<FlyTarget | null>(null);
  const [boundsTarget, setBoundsTarget] = useState<BoundsTarget | null>(null);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(12);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Filter berjenjang administratif
  const [filterProvinsi, setFilterProvinsi] = useState<string>('ALL');
  const [filterKabupaten, setFilterKabupaten] = useState<string>('ALL');
  const [filterKecamatan, setFilterKecamatan] = useState<string>('ALL');
  const [filterDesa, setFilterDesa] = useState<string>('ALL');

  const [filterYear, setFilterYear] = useState<string>('ALL');
  const [filterMonth, setFilterMonth] = useState<string>('ALL');
  const [filterCause, setFilterCause] = useState<string>('ALL');
  const [filterObject, setFilterObject] = useState<string>('ALL');
  const [filterLoss, setFilterLoss] = useState<LossFilterOption>('ALL');
  const [filterPin, setFilterPin] = useState<PinFilterOption>('ALL');
  const [sortBy, setSortBy] = useState<'default' | 'loss_desc'>('default');

  const enrichedIncidents = useMemo<EnrichedRow[]>(() => {
    return incidents.map((item) => {
      const d = parseIncidentDate(item.tanggal, item.hari);
      const admin = parseHierarchyFromIncident(item);
      return {
        item,
        ...admin,
        yearKey: d ? String(d.getFullYear()) : null,
        monthNum: d ? String(d.getMonth() + 1).padStart(2, '0') : null,
        monthYearKey: d ? toMonthKey(d) : null,
        causeCat: item.kategoriPenyebab || item.dugaanPenyebab || 'Belum Diketahui',
        objectCat: item.kategoriObjek || item.objekTerbakar || 'Lainnya',
        lossVal: parseLossAmount(item.kerugian),
      };
    });
  }, [incidents]);

  const yearOptions = useMemo(() => {
    const set = new Set<string>();
    enrichedIncidents.forEach(({ yearKey }) => {
      if (yearKey) set.add(yearKey);
    });
    return Array.from(set).sort();
  }, [enrichedIncidents]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    enrichedIncidents.forEach(({ yearKey, monthNum }) => {
      if (!monthNum) return;
      if (filterYear !== 'ALL' && yearKey !== filterYear) return;
      set.add(monthNum);
    });
    return Array.from(set).sort((a, b) => Number(a) - Number(b));
  }, [enrichedIncidents, filterYear]);

  // Opsi dropdown berjenjang: Provinsi -> Kab/Kota -> Kecamatan -> Desa/Kelurahan
  const provinsiOptions = useMemo(() => {
    const set = new Set<string>();
    enrichedIncidents.forEach(({ provinsi }) => {
      if (provinsi) set.add(provinsi);
    });
    return Array.from(set).sort();
  }, [enrichedIncidents]);

  const kabupatenOptions = useMemo(() => {
    const set = new Set<string>();
    enrichedIncidents.forEach(({ provinsi, kabupaten }) => {
      if (!kabupaten) return;
      if (filterProvinsi !== 'ALL' && provinsi !== filterProvinsi) return;
      set.add(kabupaten);
    });
    return Array.from(set).sort();
  }, [enrichedIncidents, filterProvinsi]);

  const kecamatanOptions = useMemo(() => {
    const set = new Set<string>();
    enrichedIncidents.forEach(({ provinsi, kabupaten, kecamatan }) => {
      if (!kecamatan) return;
      if (filterProvinsi !== 'ALL' && provinsi !== filterProvinsi) return;
      if (filterKabupaten !== 'ALL' && kabupaten !== filterKabupaten) return;
      set.add(kecamatan);
    });
    return Array.from(set).sort();
  }, [enrichedIncidents, filterProvinsi, filterKabupaten]);

  const desaOptions = useMemo(() => {
    const set = new Set<string>();
    enrichedIncidents.forEach(({ provinsi, kabupaten, kecamatan, desa }) => {
      if (!desa) return;
      if (filterProvinsi !== 'ALL' && provinsi !== filterProvinsi) return;
      if (filterKabupaten !== 'ALL' && kabupaten !== filterKabupaten) return;
      if (filterKecamatan !== 'ALL' && kecamatan !== filterKecamatan) return;
      set.add(desa);
    });
    return Array.from(set).sort();
  }, [enrichedIncidents, filterProvinsi, filterKabupaten, filterKecamatan]);

  const causeList = useMemo(() => {
    const set = new Set<string>();
    enrichedIncidents.forEach(({ causeCat }) => {
      if (causeCat && causeCat !== '-') set.add(causeCat);
    });
    return Array.from(set).sort();
  }, [enrichedIncidents]);

  const objectList = useMemo(() => {
    const set = new Set<string>();
    enrichedIncidents.forEach(({ objectCat }) => {
      if (objectCat && objectCat !== '-') set.add(objectCat);
    });
    return Array.from(set).sort();
  }, [enrichedIncidents]);

  const flyToMatchingRegion = (
    nextProv: string,
    nextKab: string,
    nextKec: string,
    nextDesa: string
  ) => {
    if (
      nextProv === 'ALL' &&
      nextKab === 'ALL' &&
      nextKec === 'ALL' &&
      nextDesa === 'ALL'
    ) {
      setFlyTarget({ lat: CIREBON_CENTER[0], lng: CIREBON_CENTER[1], zoom: 12, seq: Date.now() });
      return;
    }

    const pts: [number, number][] = [];
    enrichedIncidents.forEach(({ item, provinsi, kabupaten, kecamatan, desa }) => {
      if (!item.coords) return;
      if (nextProv !== 'ALL' && provinsi !== nextProv) return;
      if (nextKab !== 'ALL' && kabupaten !== nextKab) return;
      if (nextKec !== 'ALL' && kecamatan !== nextKec) return;
      if (nextDesa !== 'ALL' && desa !== nextDesa) return;
      pts.push([item.coords.lat, item.coords.lng]);
    });

    if (pts.length > 0) {
      setBoundsTarget({ points: pts, seq: Date.now() });
    }
  };

  const handleProvinsiChange = (nextProv: string) => {
    setFilterProvinsi(nextProv);
    setFilterKabupaten('ALL');
    setFilterKecamatan('ALL');
    setFilterDesa('ALL');
    flyToMatchingRegion(nextProv, 'ALL', 'ALL', 'ALL');
  };

  const handleKabupatenChange = (nextKab: string) => {
    setFilterKabupaten(nextKab);
    setFilterKecamatan('ALL');
    setFilterDesa('ALL');
    flyToMatchingRegion(filterProvinsi, nextKab, 'ALL', 'ALL');
  };

  const handleKecamatanChange = (nextKec: string) => {
    setFilterKecamatan(nextKec);
    setFilterDesa('ALL');
    flyToMatchingRegion(filterProvinsi, filterKabupaten, nextKec, 'ALL');
  };

  const handleDesaChange = (nextDesa: string) => {
    setFilterDesa(nextDesa);
    flyToMatchingRegion(filterProvinsi, filterKabupaten, filterKecamatan, nextDesa);
  };

  const handleYearChange = (nextYear: string) => {
    setFilterYear(nextYear);
    if (nextYear !== 'ALL' && filterMonth !== 'ALL') {
      const hasMonthInYear = enrichedIncidents.some(
        ({ yearKey, monthNum }) => yearKey === nextYear && monthNum === filterMonth
      );
      if (!hasMonthInYear) setFilterMonth('ALL');
    }
  };

  const filteredIncidents = useMemo<EnrichedRow[]>(() => {
    const q = searchQuery.trim().toLowerCase();

    const rows = enrichedIncidents.filter(
      ({
        item,
        desa,
        kecamatan,
        kabupaten,
        provinsi,
        yearKey,
        monthNum,
        causeCat,
        objectCat,
        lossVal,
      }) => {
        if (filterPin === 'MAPPED' && !item.coords) return false;
        if (filterPin === 'UNMAPPED' && item.coords !== null) return false;
        if (filterProvinsi !== 'ALL' && provinsi !== filterProvinsi) return false;
        if (filterKabupaten !== 'ALL' && kabupaten !== filterKabupaten) return false;
        if (filterKecamatan !== 'ALL' && kecamatan !== filterKecamatan) return false;
        if (filterDesa !== 'ALL' && desa !== filterDesa) return false;
        if (filterYear !== 'ALL' && yearKey !== filterYear) return false;
        if (filterMonth !== 'ALL' && monthNum !== filterMonth) return false;
        if (filterCause !== 'ALL' && causeCat !== filterCause) return false;
        if (filterObject !== 'ALL' && objectCat !== filterObject) return false;

        if (filterLoss === 'LT_10M') {
          if (lossVal === null || lossVal >= 10_000_000) return false;
        } else if (filterLoss === 'GTE_10M') {
          if (lossVal === null || lossVal < 10_000_000) return false;
        } else if (filterLoss === 'GTE_50M') {
          if (lossVal === null || lossVal < 50_000_000) return false;
        } else if (filterLoss === 'GTE_100M') {
          if (lossVal === null || lossVal < 100_000_000) return false;
        } else if (filterLoss === 'GTE_500M') {
          if (lossVal === null || lossVal < 500_000_000) return false;
        } else if (filterLoss === 'UNKNOWN') {
          if (lossVal !== null) return false;
        }

        if (q) {
          const hay = `${item.lokasi} ${item.objekTerbakar} ${item.dugaanPenyebab} ${desa} ${kecamatan} ${kabupaten} ${provinsi}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      }
    );

    if (sortBy === 'loss_desc') {
      return [...rows].sort((a, b) => {
        if (a.lossVal === null && b.lossVal === null) return 0;
        if (a.lossVal === null) return 1;
        if (b.lossVal === null) return -1;
        return b.lossVal - a.lossVal;
      });
    }
    return rows;
  }, [
    enrichedIncidents,
    searchQuery,
    filterPin,
    filterProvinsi,
    filterKabupaten,
    filterKecamatan,
    filterDesa,
    filterYear,
    filterMonth,
    filterCause,
    filterObject,
    filterLoss,
    sortBy,
  ]);

  const mappedFiltered = useMemo(
    () => filteredIncidents.filter(({ item }) => Boolean(item.coords)),
    [filteredIncidents]
  );

  const clusters = useMemo(
    () => buildClusters(mappedFiltered, zoomLevel),
    [mappedFiltered, zoomLevel]
  );

  const selectedRow = useMemo(() => {
    if (selectedId === null) return null;
    return filteredIncidents.find(({ item }) => item.id === selectedId) || null;
  }, [selectedId, filteredIncidents]);

  const selected = selectedRow?.item || null;

  const heatPoints = useMemo<[number, number, number][]>(
    () => mappedFiltered.map(({ item }) => [item.coords!.lat, item.coords!.lng, 1.0]),
    [mappedFiltered]
  );

  const stats = useMemo(() => {
    const areaMap = new Map<string, number>();
    const monthMap = new Map<string, number>();
    const causeMap = new Map<string, number>();
    let totalLoss = 0;

    // Jika Kecamatan dipilih, hitung Desa/Kelurahan terbanyak di dalamnya
    const isDrillDownDesa = filterKecamatan !== 'ALL';

    filteredIncidents.forEach(({ desa, kecamatan, kabupaten, monthYearKey, causeCat, lossVal }) => {
      if (lossVal !== null) totalLoss += lossVal;

      const areaTarget = isDrillDownDesa
        ? desa
        : kecamatan
        ? kabupaten && kabupaten !== 'Kota Cirebon'
          ? `${kecamatan} (${kabupaten})`
          : kecamatan
        : kabupaten;

      if (areaTarget) {
        areaMap.set(areaTarget, (areaMap.get(areaTarget) || 0) + 1);
      }
      if (monthYearKey) {
        const label = formatMonthShort(monthYearKey);
        monthMap.set(label, (monthMap.get(label) || 0) + 1);
      }
      if (causeCat && causeCat !== '-') {
        causeMap.set(causeCat, (causeMap.get(causeCat) || 0) + 1);
      }
    });

    return {
      areaCardTitle: isDrillDownDesa ? 'Desa/Kel. Terbanyak' : 'Wilayah Terbanyak',
      topArea: topEntry(areaMap),
      topMonth: topEntry(monthMap),
      topCause: topEntry(causeMap),
      totalLoss,
    };
  }, [filteredIncidents, filterKecamatan]);

  const selectIncident = (item: Incident) => {
    setSelectedId(item.id);
    if (item.coords) {
      setFlyTarget({
        lat: item.coords.lat,
        lng: item.coords.lng,
        zoom: 16,
        seq: Date.now(),
      });
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setFilterPin('ALL');
    setFilterProvinsi('ALL');
    setFilterKabupaten('ALL');
    setFilterKecamatan('ALL');
    setFilterDesa('ALL');
    setFilterYear('ALL');
    setFilterMonth('ALL');
    setFilterCause('ALL');
    setFilterObject('ALL');
    setFilterLoss('ALL');
    setSortBy('default');
    setFlyTarget({ lat: CIREBON_CENTER[0], lng: CIREBON_CENTER[1], zoom: 12, seq: Date.now() });
  };

  const hasValidMapsLink = Boolean(
    selected?.mapsLink && selected.mapsLink !== '-' && /^https?:\/\//i.test(selected.mapsLink)
  );

  return (
    <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)] bg-slate-950 text-slate-100">
      <aside className="w-full lg:w-[410px] bg-slate-900 border-r border-slate-800 flex flex-col h-[54%] lg:h-full z-10">
        <div className="p-3.5 border-b border-slate-800 space-y-2 overflow-y-auto max-h-[30vh] lg:max-h-none">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 truncate">
              <Filter className="w-3.5 h-3.5 text-red-500 shrink-0" />
              {filteredIncidents.length} Kejadian ({mappedFiltered.length} Titik)
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setShowHeatmap((v) => !v)}
                className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded border ${
                  showHeatmap
                    ? 'bg-red-500/20 border-red-500/50 text-red-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                <Layers className="w-3 h-3" /> Heatmap
              </button>
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="bg-slate-800/80 border border-slate-700/70 rounded-lg p-2">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-red-400" /> {stats.areaCardTitle}
              </span>
              <p className="text-xs font-bold text-white mt-0.5 truncate">
                {stats.topArea.label}{' '}
                {stats.topArea.count > 0 && (
                  <span className="text-red-400">({stats.topArea.count})</span>
                )}
              </p>
            </div>

            <div className="bg-slate-800/80 border border-slate-700/70 rounded-lg p-2">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-amber-400" /> Est. Kerugian
              </span>
              <p className="text-xs font-bold text-amber-300 mt-0.5 truncate">
                {formatRupiahShort(stats.totalLoss)}
              </p>
            </div>

            <div className="bg-slate-800/80 border border-slate-700/70 rounded-lg p-2">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-sky-400" /> Bulan Puncak
              </span>
              <p className="text-xs font-bold text-white mt-0.5 truncate">
                {stats.topMonth.label}{' '}
                {stats.topMonth.count > 0 && (
                  <span className="text-sky-400">({stats.topMonth.count})</span>
                )}
              </p>
            </div>

            <div className="bg-slate-800/80 border border-slate-700/70 rounded-lg p-2">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-orange-400" /> Penyebab Terbanyak
              </span>
              <p className="text-xs font-bold text-white mt-0.5 truncate">
                {stats.topCause.label}{' '}
                {stats.topCause.count > 0 && (
                  <span className="text-orange-400">({stats.topCause.count})</span>
                )}
              </p>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari jalan, desa/kelurahan, objek, atau penyebab..."
              className="w-full bg-slate-800 text-xs rounded-lg pl-8 pr-2.5 py-1.5 border border-slate-700 placeholder:text-slate-500 focus:outline-none focus:border-red-500"
            />
          </div>

          {/* Filter Berjenjang Wilayah: Provinsi -> Kab/Kota -> Kecamatan -> Desa/Kelurahan */}
          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={filterProvinsi}
              onChange={(e) => handleProvinsiChange(e.target.value)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Provinsi</option>
              {provinsiOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={filterKabupaten}
              onChange={(e) => handleKabupatenChange(e.target.value)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Kab/Kota</option>
              {kabupatenOptions.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <select
              value={filterKecamatan}
              onChange={(e) => handleKecamatanChange(e.target.value)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Kecamatan</option>
              {kecamatanOptions.map((kec) => (
                <option key={kec} value={kec}>
                  Kec. {kec}
                </option>
              ))}
            </select>

            <select
              value={filterDesa}
              onChange={(e) => handleDesaChange(e.target.value)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Desa/Kel.</option>
              {desaOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <select
              value={filterYear}
              onChange={(e) => handleYearChange(e.target.value)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Tahun</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  Tahun {y}
                </option>
              ))}
            </select>

            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Bulan</option>
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {MONTH_NAMES_ID[m] || m}
                </option>
              ))}
            </select>

            <select
              value={filterCause}
              onChange={(e) => setFilterCause(e.target.value)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Penyebab</option>
              {causeList.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filterObject}
              onChange={(e) => setFilterObject(e.target.value)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Objek</option>
              {objectList.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <select
              value={filterLoss}
              onChange={(e) => setFilterLoss(e.target.value as LossFilterOption)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Kerugian</option>
              <option value="LT_10M">&lt; Rp 10 Jt</option>
              <option value="GTE_10M">≥ Rp 10 Jt</option>
              <option value="GTE_50M">≥ Rp 50 Jt</option>
              <option value="GTE_100M">≥ Rp 100 Jt</option>
              <option value="GTE_500M">≥ Rp 500 Jt</option>
              <option value="UNKNOWN">Belum Diketahui</option>
            </select>

            <select
              value={filterPin}
              onChange={(e) => setFilterPin(e.target.value as PinFilterOption)}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="ALL">Semua Titik</option>
              <option value="MAPPED">Ada Pin Point</option>
              <option value="UNMAPPED">Tanpa Pin Point</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'default' | 'loss_desc')}
              className="bg-slate-800 text-xs rounded-lg px-2 py-1.5 border border-slate-700 focus:outline-none focus:border-red-500"
            >
              <option value="default">Urutan Sheet</option>
              <option value="loss_desc">Kerugian Tertinggi</option>
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
          {filteredIncidents.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Tidak ada kejadian yang cocok dengan filter saat ini.
            </div>
          ) : (
            filteredIncidents.map(({ item, displayArea }) => (
              <button
                key={item.id}
                onClick={() => selectIncident(item)}
                className={`w-full text-left p-3.5 transition hover:bg-slate-800/60 ${
                  selectedId === item.id ? 'bg-red-950/40 border-l-4 border-red-500' : ''
                }`}
              >
                <div className="flex justify-between items-start gap-2">
                  <span className="text-xs font-medium text-red-400">
                    {item.hari}, {item.tanggal} • {item.waktu}
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 truncate max-w-[145px]">
                    {displayArea}
                  </span>
                </div>
                <h3 className="font-semibold text-sm text-white mt-1 line-clamp-1">
                  {item.objekTerbakar}
                </h3>
                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.lokasi}</p>
                <div className="flex items-center justify-between mt-1.5 gap-2">
                  <p className="text-[11px] text-amber-300/90">Kerugian: {item.kerugian}</p>
                  {!item.coords ? (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                      Tanpa Pin Point
                    </span>
                  ) : item.coords.source === 'Perkiraan Alamat' ? (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800/70">
                      Perkiraan Alamat
                    </span>
                  ) : null}
                </div>
              </button>
            ))
          )}
        </div>
      </aside>

      <div className="flex-1 relative h-[46%] lg:h-full">
        <MapContainer center={CIREBON_CENTER} zoom={12} className="w-full h-full z-0">
          <TileLayer
            attribution="&copy; Google Maps"
            url="https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
          />
          <MapController
            flyTarget={flyTarget}
            boundsTarget={boundsTarget}
            onZoomChange={setZoomLevel}
          />
          <HeatmapLayer points={heatPoints} enabled={showHeatmap} />

          {clusters.map((cluster) => {
            const count = cluster.items.length;

            if (count > 1) {
              return (
                <Marker
                  key={cluster.id}
                  position={[cluster.lat, cluster.lng]}
                  icon={createClusterIcon(count, showHeatmap)}
                >
                  <Popup>
                    <div className="text-slate-900 text-xs space-y-1.5 w-[240px]">
                      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-1">
                        <p className="font-bold text-red-600 text-sm">{count} Kejadian di Area Ini</p>
                        {zoomLevel < 16 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFlyTarget({
                                lat: cluster.lat,
                                lng: cluster.lng,
                                zoom: Math.min(zoomLevel + 2, 16),
                                seq: Date.now(),
                              })
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-900 text-white hover:bg-slate-700 shrink-0"
                          >
                            <ZoomIn className="w-3 h-3" /> Zoom
                          </button>
                        )}
                      </div>
                      <div className="max-h-40 overflow-y-auto divide-y divide-slate-200">
                        {cluster.items.map(({ item }) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            className="w-full text-left py-1.5 px-1 hover:bg-slate-100 rounded transition"
                          >
                            <p className="font-semibold text-slate-900 line-clamp-1">
                              {item.objekTerbakar}
                            </p>
                            <p className="text-[10px] text-slate-600">
                              {item.tanggal} • {item.waktu}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </Popup>
                </Marker>
              );
            }

            const { item, desa, kecamatan, kabupaten } = cluster.items[0];
            if (showHeatmap && zoomLevel <= 13 && item.id !== selectedId) {
              return null;
            }

            const adminLine = [desa, kecamatan ? `Kec. ${kecamatan}` : '', kabupaten]
              .filter(Boolean)
              .join(', ');

            return (
              <Marker
                key={item.id}
                position={[item.coords!.lat, item.coords!.lng]}
                icon={fullFireIcon}
                eventHandlers={{ click: () => setSelectedId(item.id) }}
              >
                <Popup>
                  <div className="text-slate-900 text-xs space-y-1 max-w-[235px]">
                    <p className="font-bold text-red-600 text-sm">{item.objekTerbakar}</p>
                    <p className="text-slate-600">
                      {item.tanggal} ({item.waktu})
                    </p>
                    {adminLine && (
                      <p className="font-medium text-slate-800">
                        {adminLine}
                        {item.coords?.source && item.coords.source !== 'Pin Maps'
                          ? ` • ${item.coords.source}`
                          : ''}
                      </p>
                    )}
                    <p>{item.lokasi}</p>
                    <p className="font-medium pt-1">Penyebab: {item.dugaanPenyebab}</p>
                    <p className="font-medium">Kerugian: {item.kerugian}</p>
                    <p className="font-medium">Durasi: {item.durasi}</p>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>

        {showHeatmap && !selected && (
          <div className="absolute bottom-5 left-3 z-[900] bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-lg px-3 py-2 text-[10px] text-slate-300 shadow-lg pointer-events-none">
            <span className="font-semibold text-slate-200 block mb-1">Intensitas Heatmap</span>
            <div className="flex items-center gap-2">
              <span className="text-sky-300">Jarang</span>
              <div
                className="w-24 h-2 rounded-full"
                style={{
                  background:
                    'linear-gradient(90deg, #38bdf8 0%, #22c55e 28%, #facc15 55%, #f97316 78%, #ef4444 92%, #fef08a 100%)',
                }}
              />
              <span className="text-amber-200 font-semibold">Padat</span>
            </div>
          </div>
        )}

        {selected && selectedRow && (
          <div className="absolute bottom-3 left-3 right-3 max-h-[65vh] lg:max-h-none lg:left-auto lg:right-4 lg:top-4 lg:bottom-4 lg:w-96 bg-slate-900/95 backdrop-blur-md border border-slate-700 rounded-xl shadow-2xl p-5 overflow-y-auto z-[1000]">
            <div className="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                  <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded bg-red-500/20 text-red-400">
                    {selected.statusValidasi} • {selectedRow.displayArea}
                  </span>
                  {!selected.coords ? (
                    <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      Tanpa Pin Point
                    </span>
                  ) : (
                    selected.coords.source &&
                    selected.coords.source !== 'Pin Maps' && (
                      <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded bg-sky-500/20 text-sky-300">
                        {selected.coords.source}
                      </span>
                    )
                  )}
                </div>
                <h2 className="text-base font-bold text-white">{selected.objekTerbakar}</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selected.hari}, {selected.tanggal} • Pukul {selected.waktu}
                </p>
              </div>
              <button
                onClick={() => setSelectedId(null)}
                className="text-slate-400 hover:text-white text-sm px-2 py-1 rounded bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block">Lokasi Kejadian:</span>
                <p className="text-slate-100 font-medium">{selected.lokasi}</p>
                {(selectedRow.desa ||
                  selectedRow.kecamatan ||
                  selectedRow.kabupaten ||
                  selectedRow.provinsi) && (
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {[
                      selectedRow.desa && `Kel/Desa ${selectedRow.desa}`,
                      selectedRow.kecamatan && `Kec. ${selectedRow.kecamatan}`,
                      selectedRow.kabupaten,
                      selectedRow.provinsi,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </p>
                )}
                {hasValidMapsLink && (
                  <a
                    href={selected.mapsLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-400 hover:underline mt-1"
                  >
                    Buka di Google Maps <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-800/60 p-3 rounded-lg">
                <div>
                  <span className="text-slate-400 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-orange-400" /> Dugaan Penyebab
                  </span>
                  <p className="font-semibold text-white mt-0.5">{selected.dugaanPenyebab}</p>
                </div>
                <div>
                  <span className="text-slate-400 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" /> Durasi Penanganan
                  </span>
                  <p className="font-semibold text-white mt-0.5">{selected.durasi}</p>
                </div>
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-3">
                <p className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-red-400" /> Pengerahan & Operasional
                </p>
                <p>
                  <span className="text-slate-400">Unit:</span> {selected.unit}
                </p>
                <p>
                  <span className="text-slate-400">Media Pemadam:</span> {selected.mediaPemadam}
                </p>
                <p>
                  <span className="text-slate-400">Luas Terbakar:</span> {selected.luasArea}
                </p>
                <p>
                  <span className="text-slate-400">Timeline:</span> Berangkat {selected.waktuMenuju} → Tiba{' '}
                  {selected.waktuTiba} → Padam {selected.awalPemadaman} → Selesai {selected.selesaiOperasi}
                </p>
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-3">
                <p className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-400" /> Personel ({selected.peleton})
                </p>
                <p>
                  <span className="text-slate-400">Danton / Wadanton:</span> {selected.danton} /{' '}
                  {selected.wadanton}
                </p>
                <p>
                  <span className="text-slate-400">Jumlah Personel:</span> {selected.jumlahPersonel}
                </p>
                {selected.petugas && selected.petugas !== '-' && (
                  <p>
                    <span className="text-slate-400">Petugas Pelaksana:</span> {selected.petugas}
                  </p>
                )}
                <p>
                  <span className="text-slate-400">Unsur Eksternal:</span> {selected.eksternal}
                </p>
              </div>

              <div className="space-y-1.5 border-t border-slate-800 pt-3">
                <p className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-400" /> Dampak & Korban
                </p>
                <p>
                  <span className="text-slate-400">Perkiraan Kerugian:</span> {selected.kerugian}
                </p>
                <p>
                  <span className="text-slate-400">Aset Terselamatkan:</span> {selected.asetSelamat}
                </p>
                <div className="grid grid-cols-2 gap-1 pt-1 text-[11px]">
                  <span className="bg-emerald-950/60 text-emerald-300 px-2 py-1 rounded">
                    Selamat: {selected.korbanSelamat}
                  </span>
                  <span className="bg-red-950/60 text-red-300 px-2 py-1 rounded">
                    Meninggal: {selected.korbanMeninggal}
                  </span>
                  <span className="bg-orange-950/60 text-orange-300 px-2 py-1 rounded">
                    Luka Bakar: {selected.korbanLukaBakar}
                  </span>
                  <span className="bg-slate-800 text-slate-300 px-2 py-1 rounded">
                    Luka Lain: {selected.korbanLainnya}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}