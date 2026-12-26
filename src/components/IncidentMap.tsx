'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DASHBOARD_CONFIG } from '@/lib/config';
import { IncidentItem } from '@/lib/types';
import {
  AdminBoundaryCollection,
  loadCirebonAdminBoundaries,
} from '@/lib/cirebonGeo';
import {
  BOUNDARY_CLASS,
  DESA_FILL,
  DESA_FILL_SELECTED,
  KEC_FILL,
  KEC_FILL_SELECTED,
  PIN_COLOR,
  PIN_SELECTED_COLOR,
  boundaryColors,
} from '@/lib/mapPalette';
import { buildCountScale, ZERO_FILL, type CountScale } from '@/lib/choropleth';
import {
  DESA_ZOOM,
  INITIAL_CITY_ZOOM,
  KECAMATAN_ZOOM,
  POINT_MIN_ZOOM,
  isCompactPills,
  paintLevelFor,
  resolveGroupLevel,
  type AdminGroupLevel,
  type GroupMode,
} from '@/lib/groupLevel';

import { getUiText, type AppLang } from '@/lib/i18n';
import { HeatmapCanvasOverlay } from '@/lib/heatmapLayer';

/** Keadaan pewarnaan wilayah; dibaca lewat ref agar handler hover Leaflet tidak memakai nilai basi. */
interface PaintState {
  level: 'kecamatan' | 'desa' | null;
  kecScale: CountScale;
  desaScale: CountScale;
  kecCounts: Record<string, number>;
  desaCounts: Record<string, number>;
  activeKecamatan: string;
  activeDesa: string;
}

function isKecInScope(p: PaintState, kec: string): boolean {
  if (!p.activeKecamatan) return true;
  return p.activeKecamatan.toLowerCase() === kec.toLowerCase();
}

function isDesaInScope(p: PaintState, desa: string, kec = ''): boolean {
  if (p.activeDesa) return p.activeDesa.toLowerCase() === desa.toLowerCase();
  if (p.activeKecamatan) return p.activeKecamatan.toLowerCase() === kec.toLowerCase();
  return true;
}

/** Isi poligon kecamatan: bedakan jelas antara di luar filter, 0 kejadian (masuk filter), dan > 0 kejadian. */
function kecFill(p: PaintState, kec: string, isSelected: boolean) {
  const count = p.kecCounts[kec.toLowerCase()] || 0;
  const inScope = isKecInScope(p, kec);
  if (p.level === 'kecamatan') {
    if (!inScope) {
      return { fillColor: 'transparent', fillOpacity: 0, opacity: 0.35 };
    }
    return {
      fillColor: p.kecScale.colorFor(count),
      fillOpacity: count > 0 ? (isSelected ? 0.62 : 0.5) : 0.32,
      opacity: 1,
    };
  }
  if (!inScope) {
    return { fillColor: 'transparent', fillOpacity: 0, opacity: 0.35 };
  }
  return {
    fillColor: isSelected ? KEC_FILL_SELECTED : KEC_FILL,
    fillOpacity: isSelected ? 0.14 : 0.03,
    opacity: 1,
  };
}

function desaFill(p: PaintState, desa: string, isSelected: boolean, kec = '') {
  const count = p.desaCounts[desa.toLowerCase()] || 0;
  const inScope = isDesaInScope(p, desa, kec);
  if (p.level === 'desa') {
    if (!inScope) {
      return { fillColor: 'transparent', fillOpacity: 0, opacity: 0.3 };
    }
    return {
      fillColor: p.desaScale.colorFor(count),
      fillOpacity: count > 0 ? (isSelected ? 0.66 : 0.55) : 0.34,
      opacity: 1,
    };
  }
  if (!inScope) {
    return { fillColor: 'transparent', fillOpacity: 0, opacity: 0.3 };
  }
  return {
    fillColor: isSelected ? DESA_FILL_SELECTED : DESA_FILL,
    fillOpacity: isSelected ? 0.18 : 0.04,
    opacity: 1,
  };
}

interface IncidentMapProps {
  incidents: IncidentItem[];
  selectedIncident: IncidentItem | null;
  focusRequest?: { incident: IncidentItem; nonce: number } | null;
  resetViewNonce?: number;
  activeKabupaten?: string;
  activeKecamatan: string;
  activeDesa?: string;
  theme: 'dark' | 'light';
  lang?: AppLang;
  onSelectIncident: (item: IncidentItem) => void;
  onSelectKecamatan: (kecamatan: string) => void;
  onSelectKabupaten?: (kabupaten: string) => void;
  onSelectDesa?: (desa: string, kecamatan?: string, kabupaten?: string) => void;
  onZoomOutClearFilter?: (level: 'desa' | 'kecamatan' | 'kabupaten') => void;
}


const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

const MOBILE_BREAKPOINT = 1024;
const DESKTOP_DRAWER_OFFSET_PX = 186; // Setengah dari drawer kanan (360px + 12px)

// Jendela waktu (ms) untuk membedakan gerakan peta otomatis vs. gerakan pengguna.
const PROGRAMMATIC_WINDOW_MS = 1500;
const SKIP_AUTOFIT_WINDOW_MS = 1500;

// Ukuran sheet detail di ponsel/tablet (ringkas) agar pin tidak tertutup. Lihat mobile.css (.detail-drawer).
const MOBILE_SHEET_OFFSET_PX = 150;
const MOBILE_SHEET_COVER_PX = 300;
const MOBILE_SHEET_PAN_PX = 160;

type MappableIncident = IncidentItem & { lat: number; lng: number };

interface RegionCluster {
  id: string;
  label: string;
  subLabel: string;
  kecamatan?: string;
  kabupaten?: string;
  lat: number;
  lng: number;
  items: MappableIncident[];
}

/** Layar sentuh butuh area tekan lebih besar (jari ≈ 40px, kursor ≈ 14px). */
function getMarkerRadii(): { base: number; selected: number } {
  const coarse =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  return coarse ? { base: 10, selected: 13 } : { base: 7, selected: 10 };
}

/** Cincin pin terpilih: hitam di tema terang, kuning di tema gelap. */
function getSelectedRing(theme: 'dark' | 'light'): string {
  return theme === 'dark' ? '#fbbf24' : '#000000';
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface RegionCenters {
  city: Map<string, [number, number]>;
  kecamatan: Map<string, [number, number]>;
  desa: Map<string, [number, number]>;
  desaFallback: Map<string, [number, number]>;
}

function groupIncidentsByRegion(
  items: MappableIncident[],
  level: Exclude<AdminGroupLevel, 'point'>,
  regionCenters?: RegionCenters
): RegionCluster[] {
  const grouped = new Map<string, MappableIncident[]>();

  items.forEach((item) => {
    let key = '';
    if (level === 'kabupaten') {
      const kab = (item.kabupaten || '').trim() || 'Wilayah Lainnya';
      key = kab;
    } else if (level === 'kecamatan') {
      const kec = (item.kecamatan || '').trim() || 'Kec. Tidak Tercatat';
      const kab = (item.kabupaten || '').trim();
      key = `${kec}||${kab}`;
    } else {
      const desa = (item.desa || '').trim() || 'Kel/Desa Tidak Tercatat';
      const kec = (item.kecamatan || '').trim();
      const kab = (item.kabupaten || '').trim();
      key = `${desa}||${kec}||${kab}`;
    }

    const list = grouped.get(key) || [];
    list.push(item);
    grouped.set(key, list);
  });

  const clusters: RegionCluster[] = [];

  grouped.forEach((groupItems, rawKey) => {
    const parts = rawKey.split('||');
    const label = parts[0];
    const subLabel = parts.slice(1).filter(Boolean).join(', ');

    const sumLat = groupItems.reduce((acc, cur) => acc + cur.lat, 0);
    const sumLng = groupItems.reduce((acc, cur) => acc + cur.lng, 0);

    let centerLat = sumLat / groupItems.length;
    let centerLng = sumLng / groupItems.length;

    if (level === 'kabupaten') {
      const normKab = label.toLowerCase();
      const polyCenter = regionCenters?.city.get(normKab);
      if (polyCenter) {
        centerLat = polyCenter[0];
        centerLng = polyCenter[1];
      } else if (normKab === 'kota cirebon') {
        centerLat = -6.7185;
        centerLng = 108.5565;
      } else if (normKab === 'kabupaten cirebon' || normKab === 'kab. cirebon') {
        centerLat = -6.7615;
        centerLng = 108.4795;
      }
    } else if (level === 'kecamatan' && regionCenters) {
      const polyCenter = regionCenters.kecamatan.get(label.toLowerCase());
      if (polyCenter) {
        centerLat = polyCenter[0];
        centerLng = polyCenter[1];
      }
    } else if (level === 'desa' && regionCenters) {
      const normDesa = label.toLowerCase();
      const normKec = (parts[1] || '').toLowerCase();
      const polyCenter =
        regionCenters.desa.get(`${normDesa}||${normKec}`) ||
        regionCenters.desaFallback.get(normDesa);
      if (polyCenter) {
        centerLat = polyCenter[0];
        centerLng = polyCenter[1];
      }
    }

    clusters.push({
      id: `${level}-${rawKey}`,
      label,
      subLabel,
      kecamatan: level === 'desa' ? parts[1] || '' : level === 'kecamatan' ? parts[0] : '',
      kabupaten: level === 'desa' ? parts[2] || '' : level === 'kecamatan' ? parts[1] || '' : parts[0],
      lat: centerLat,
      lng: centerLng,
      items: groupItems,
    });
  });

  return clusters.sort((a, b) => b.items.length - a.items.length);
}

type GeoRing = number[][];

function ringSignedArea(ring: GeoRing): number {
  let sum = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % n];
    sum += x0 * y1 - x1 * y0;
  }
  return sum * 0.5;
}

function ringCentroid(ring: GeoRing): [number, number] | null {
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % n];
    const cross = x0 * y1 - x1 * y0;
    area2 += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (Math.abs(area2) < 1e-12) return null;
  return [cx / (3 * area2), cy / (3 * area2)];
}

function pointInRing(x: number, y: number, ring: GeoRing): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToRing(x: number, y: number, ring: GeoRing): number {
  let minSq = Infinity;
  for (let i = 0, n = ring.length; i < n; i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % n];
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / lenSq)) : 0;
    const px = ax + t * dx;
    const py = ay + t * dy;
    const dSq = (x - px) * (x - px) + (y - py) * (y - py);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

/**
 * Titik tengah geometris poligon (centroid shoelace dari garis tepi).
 * Jika poligon cekung sehingga centroid jatuh di luar, cari titik terjauh dari tepi di dalam poligon.
 */
function getPolygonCenter(geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] }): [number, number] | null {
  let rings: GeoRing[] = [];
  if (geometry.type === 'Polygon') {
    const coords = geometry.coordinates as number[][][];
    rings = coords[0] ? [coords[0]] : [];
  } else if (geometry.type === 'MultiPolygon') {
    const coords = geometry.coordinates as number[][][][];
    rings = coords.map((poly) => poly[0]).filter((r): r is GeoRing => Array.isArray(r) && r.length >= 3);
  }
  if (!rings.length) return null;

  let mainRing = rings[0];
  let maxArea = Math.abs(ringSignedArea(mainRing));
  for (let i = 1; i < rings.length; i++) {
    const a = Math.abs(ringSignedArea(rings[i]));
    if (a > maxArea) {
      maxArea = a;
      mainRing = rings[i];
    }
  }

  const c = ringCentroid(mainRing);
  if (c && Number.isFinite(c[0]) && Number.isFinite(c[1]) && pointInRing(c[0], c[1], mainRing)) {
    return [c[1], c[0]]; // GeoJSON [lng, lat] -> Leaflet [lat, lng]
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of mainRing) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const steps = 24;
  let bestX = (minX + maxX) * 0.5;
  let bestY = (minY + maxY) * 0.5;
  let bestDist = -1;
  for (let ix = 1; ix < steps; ix++) {
    const x = minX + ((maxX - minX) * ix) / steps;
    for (let iy = 1; iy < steps; iy++) {
      const y = minY + ((maxY - minY) * iy) / steps;
      if (!pointInRing(x, y, mainRing)) continue;
      const d = distToRing(x, y, mainRing);
      if (d > bestDist) {
        bestDist = d;
        bestX = x;
        bestY = y;
      }
    }
  }
  return Number.isFinite(bestY) && Number.isFinite(bestX) ? [bestY, bestX] : null;
}

function getDrawerSafeCenter(
  map: L.Map,
  targetLatLng: L.LatLng,
  zoom: number
): L.LatLng {
  const viewportWidth =
    typeof window !== 'undefined' ? window.innerWidth : map.getSize().x;
  const isMobileOrTablet = viewportWidth < MOBILE_BREAKPOINT;
  const offset: [number, number] = isMobileOrTablet
    ? [0, MOBILE_SHEET_OFFSET_PX]
    : [DESKTOP_DRAWER_OFFSET_PX, 0];
  const projected = map.project(targetLatLng, zoom);
  return map.unproject(projected.add(offset), zoom);
}

export default function IncidentMap({
  incidents,
  selectedIncident,
  focusRequest,
  resetViewNonce = 0,
  activeKabupaten = '',
  activeKecamatan,
  activeDesa = '',
  theme,
  lang = 'id',
  onSelectIncident,
  onSelectKecamatan,
  onSelectKabupaten,
  onSelectDesa,
  onZoomOutClearFilter,
}: IncidentMapProps) {
  const t = getUiText(lang);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const boundaryLayerRef = useRef<L.LayerGroup | null>(null);
  const desaLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const kecGeoJsonRef = useRef<L.GeoJSON | null>(null);
  const desaGeoJsonRef = useRef<L.GeoJSON | null>(null);
  const cityGeoJsonRef = useRef<L.GeoJSON | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersMapRef = useRef<Record<string, L.CircleMarker>>({});
  const lastDatasetSigRef = useRef<string>('');
  const isInitialLoadRef = useRef<boolean>(true);
  const skipAutoFitUntilRef = useRef<number>(0);
  const prevZoomRef = useRef<number>(INITIAL_CITY_ZOOM);
  const programmaticUntilRef = useRef<number>(0);
  const themeRef = useRef(theme);
  const levelMenuRef = useRef<HTMLDivElement | null>(null);
  const layerMenuRef = useRef<HTMLDivElement | null>(null);
  const labelMenuRef = useRef<HTMLDivElement | null>(null);

  const [boundaryData, setBoundaryData] =
    useState<AdminBoundaryCollection | null>(null);
  const [groupMode, setGroupMode] = useState<GroupMode>('auto');
  const [levelMenuOpen, setLevelMenuOpen] = useState(false);
  const [layerMode, setLayerMode] = useState<'choropleth' | 'heatmap' | 'none'>('choropleth');
  const [layerMenuOpen, setLayerMenuOpen] = useState(false);
  const [labelMode, setLabelMode] = useState<'full' | 'count' | 'hide'>('full');
  const [labelMenuOpen, setLabelMenuOpen] = useState(false);
  const colorByCount = layerMode === 'choropleth';
  const showHeatmap = layerMode === 'heatmap';
  const heatmapRef = useRef<HeatmapCanvasOverlay | null>(null);

  useEffect(() => {
    if (!levelMenuOpen && !layerMenuOpen && !labelMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (levelMenuOpen && levelMenuRef.current && !levelMenuRef.current.contains(target)) {
        setLevelMenuOpen(false);
      }
      if (layerMenuOpen && layerMenuRef.current && !layerMenuRef.current.contains(target)) {
        setLayerMenuOpen(false);
      }
      if (labelMenuOpen && labelMenuRef.current && !labelMenuRef.current.contains(target)) {
        setLabelMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLevelMenuOpen(false);
        setLayerMenuOpen(false);
        setLabelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [levelMenuOpen, layerMenuOpen, labelMenuOpen]);
  const clusterEnabled = groupMode !== 'point';
  const [currentZoom, setCurrentZoom] = useState(INITIAL_CITY_ZOOM);

  const onSelectIncidentRef = useRef(onSelectIncident);
  const onSelectKecamatanRef = useRef(onSelectKecamatan);
  const onSelectKabupatenRef = useRef(onSelectKabupaten);
  const onSelectDesaRef = useRef(onSelectDesa);
  const onZoomOutClearFilterRef = useRef(onZoomOutClearFilter);
  const activeKabRef = useRef(activeKabupaten);
  const activeKecRef = useRef(activeKecamatan);
  const activeDesaRef = useRef(activeDesa);
  const paintRef = useRef<PaintState>({
    level: null,
    kecScale: buildCountScale([]),
    desaScale: buildCountScale([]),
    kecCounts: {},
    desaCounts: {},
    activeKecamatan: '',
    activeDesa: '',
  });

  useEffect(() => {
    themeRef.current = theme;
    onSelectIncidentRef.current = onSelectIncident;
    onSelectKecamatanRef.current = onSelectKecamatan;
    onSelectKabupatenRef.current = onSelectKabupaten;
    onSelectDesaRef.current = onSelectDesa;
    onZoomOutClearFilterRef.current = onZoomOutClearFilter;
    activeKabRef.current = activeKabupaten;
    activeKecRef.current = activeKecamatan;
    activeDesaRef.current = activeDesa;
  });

  const selectedId = selectedIncident?.id || null;

  const mappableIncidents = useMemo(
    () =>
      incidents.filter(
        (i): i is MappableIncident =>
          i.isInServiceArea && i.lat !== null && i.lng !== null
      ),
    [incidents]
  );

  const kecCounts = useMemo(() => {
    const map: Record<string, number> = {};
    incidents.forEach((item) => {
      if (item.kecamatan) {
        const key = item.kecamatan.toLowerCase();
        map[key] = (map[key] || 0) + 1;
      }
    });
    return map;
  }, [incidents]);

  const desaCounts = useMemo(() => {
    const map: Record<string, number> = {};
    incidents.forEach((item) => {
      if (item.desa) {
        const key = item.desa.toLowerCase();
        map[key] = (map[key] || 0) + 1;
      }
    });
    return map;
  }, [incidents]);

  const regionCenters = useMemo<RegionCenters>(() => {
    const centers: RegionCenters = {
      city: new Map(),
      kecamatan: new Map(),
      desa: new Map(),
      desaFallback: new Map(),
    };
    if (!boundaryData) return centers;
    boundaryData.features.forEach((feat) => {
      try {
        const c = getPolygonCenter(feat.geometry);
        if (!c || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) return;
        const level = feat.properties.level;
        if (level === 'city') {
          const name = String(feat.properties.kabupaten || feat.properties.name || 'kota cirebon')
            .trim()
            .toLowerCase();
          centers.city.set(name, c);
          if (!centers.city.has('kota cirebon')) {
            centers.city.set('kota cirebon', c);
          }
        } else if (level === 'kecamatan') {
          const kec = String(feat.properties.kecamatan || '').trim().toLowerCase();
          if (kec) centers.kecamatan.set(kec, c);
        } else if (level === 'desa') {
          const desa = String(feat.properties.name || '').trim().toLowerCase();
          const kec = String(feat.properties.kecamatan || '').trim().toLowerCase();
          if (desa) {
            centers.desa.set(`${desa}||${kec}`, c);
            if (!centers.desaFallback.has(desa)) {
              centers.desaFallback.set(desa, c);
            }
          }
        }
      } catch {
        /* abaikan geometri tidak valid */
      }
    });
    return centers;
  }, [boundaryData]);

  // Level kelompok: lihat resolveGroupLevel (lib/groupLevel.ts). "Otomatis" mengikuti zoom; level yang dikunci
  // (termasuk yang menempel setelah drill-down) tetap berlaku saat zoom out.
  const activeGroupLevel: AdminGroupLevel = resolveGroupLevel(groupMode, currentZoom);

  // Batas kel/desa juga tampil saat level Kel/Desa aktif walau zoom masih jauh.
  const showDesaBoundaries = currentZoom >= DESA_ZOOM || activeGroupLevel === 'desa';

  // Pewarnaan menurut jumlah: skala dihitung dari data yang sedang tampil (ikut filter).
  const kecScale = useMemo(() => buildCountScale(Object.values(kecCounts)), [kecCounts]);
  const desaScale = useMemo(() => buildCountScale(Object.values(desaCounts)), [desaCounts]);
  const paintLevel = paintLevelFor(activeGroupLevel, colorByCount);
  const activeScale: CountScale | null =
    paintLevel === 'kecamatan' ? kecScale : paintLevel === 'desa' ? desaScale : null;
  useEffect(() => {
    paintRef.current = {
      level: paintLevel,
      kecScale,
      desaScale,
      kecCounts,
      desaCounts,
      activeKecamatan,
      activeDesa,
    };
  }, [paintLevel, kecScale, desaScale, kecCounts, desaCounts, activeKecamatan, activeDesa]);

  // Pill ringkas (hanya angka) bila level dipaksa lebih halus daripada yang nyaman untuk zoom saat ini.
  const compactPills = isCompactPills(activeGroupLevel, currentZoom);

  // 1. Inisialisasi peta di zoom 12 (skala 3 km = tingkat Kota/Kab)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [
        DASHBOARD_CONFIG.serviceArea.centerLat,
        DASHBOARD_CONFIG.serviceArea.centerLng,
      ],
      zoom: INITIAL_CITY_ZOOM,
    });

    tileLayerRef.current = L.tileLayer(OSM_TILE_URL, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: themeRef.current === 'dark' ? 'map-tiles-dark' : '',
    }).addTo(map);

    L.control.scale({ imperial: false }).addTo(map);

    boundaryLayerRef.current = L.layerGroup().addTo(map);
    desaLayerGroupRef.current = L.layerGroup(); // Belum ditambahkan sampai zoom >= 14 (500 m)
    markersLayerRef.current = L.layerGroup().addTo(map);
    heatmapRef.current = new HeatmapCanvasOverlay(map);
    mapRef.current = map;
    setCurrentZoom(map.getZoom());
    prevZoomRef.current = map.getZoom();

    const handleZoomEnd = () => {
      const nextZoom = map.getZoom();
      const prevZoom = prevZoomRef.current;
      prevZoomRef.current = nextZoom;
      setCurrentZoom(nextZoom);

      // Abaikan jika zoom berubah karena flyTo / fitBounds otomatis
      if (Date.now() < programmaticUntilRef.current) {
        programmaticUntilRef.current = 0;
        return;
      }

      // Hapus filter wilayah bertingkat & aktifkan skipAutoFit HANYA jika ada filter wilayah yang aktif
      if (nextZoom < prevZoom && onZoomOutClearFilterRef.current) {
        const hasKab = Boolean(activeKabRef.current);
        const hasKec = Boolean(activeKecRef.current);
        const hasDesa = Boolean(activeDesaRef.current);

        if (nextZoom <= INITIAL_CITY_ZOOM) {
          if (hasKab || hasKec || hasDesa) {
            skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
            onZoomOutClearFilterRef.current('kabupaten');
          }
        } else if (nextZoom <= KECAMATAN_ZOOM) {
          if (hasKec || hasDesa) {
            skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
            onZoomOutClearFilterRef.current('kecamatan');
          }
        } else if (nextZoom <= DESA_ZOOM) {
          if (hasDesa) {
            skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
            onZoomOutClearFilterRef.current('desa');
          }
        }
      }
    };

    map.on('zoomend', handleZoomEnd);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(containerRef.current);

    let cancelled = false;
    loadCirebonAdminBoundaries().then((geoData) => {
      if (!cancelled) setBoundaryData(geoData);
    });

    return () => {
      cancelled = true;
      resizeObserver.disconnect();
      map.off('zoomend', handleZoomEnd);
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      boundaryLayerRef.current = null;
      desaLayerGroupRef.current = null;
      kecGeoJsonRef.current = null;
      desaGeoJsonRef.current = null;
      cityGeoJsonRef.current = null;
      markersLayerRef.current = null;
      markersMapRef.current = {};
      heatmapRef.current?.remove();
      heatmapRef.current = null;
    };
  }, []);

  // Sync layer heatmap dengan data kejadian terfilter & status toggle
  useEffect(() => {
    const heat = heatmapRef.current;
    if (!heat) return;
    heat.setPoints(
      mappableIncidents.map((i) => ({ lat: i.lat, lng: i.lng, intensity: 1 }))
    );
    heat.setVisible(showHeatmap);
  }, [mappableIncidents, showHeatmap]);

  // 2. Update filter CSS dark/light tile
  useEffect(() => {
    const container = tileLayerRef.current?.getContainer();
    if (!container) return;
    if (theme === 'dark') {
      container.classList.add('map-tiles-dark');
    } else {
      container.classList.remove('map-tiles-dark');
    }
  }, [theme]);

  // 3. Bangun layer GeoJSON batas Kota, Kecamatan, dan Desa/Kelurahan
  useEffect(() => {
    const layerGroup = boundaryLayerRef.current;
    const desaGroup = desaLayerGroupRef.current;
    if (!layerGroup || !desaGroup || !boundaryData) return;

    layerGroup.clearLayers();
    desaGroup.clearLayers();
    kecGeoJsonRef.current = null;
    desaGeoJsonRef.current = null;
    cityGeoJsonRef.current = null;

    const kecFeatures = boundaryData.features.filter(
      (f) => f.properties.level === 'kecamatan'
    );
    const desaFeatures = boundaryData.features.filter(
      (f) => f.properties.level === 'desa'
    );
    const cityFeatures = boundaryData.features.filter(
      (f) => f.properties.level === 'city'
    );

    if (kecFeatures.length > 0) {
      kecGeoJsonRef.current = L.geoJSON(
        {
          type: 'FeatureCollection',
          features: kecFeatures,
        } as GeoJSON.GeoJsonObject,
        {
          style: (feature) => {
            const kec = feature?.properties?.kecamatan || '';
            const isSelected =
              activeKecRef.current.toLowerCase() === kec.toLowerCase();
            return {
              className: BOUNDARY_CLASS,
              color: boundaryColors(themeRef.current).kec,
              weight: isSelected ? 2.5 : 1.5,
              dashArray: '5, 5',
              ...kecFill(paintRef.current, kec, isSelected),
            };
          },
          onEachFeature: (feature, polyLayer) => {
            const kec = feature?.properties?.kecamatan || '';
            polyLayer.bindTooltip(`<strong>Kec. ${escapeHtml(kec)}</strong>`, {
              sticky: true,
              direction: 'top',
            });

            polyLayer.on({
              mouseover: (e) => {
                const target = e.target as L.Path;
                const isSelHover = activeKecRef.current.toLowerCase() === kec.toLowerCase();
                const baseKec = kecFill(paintRef.current, kec, isSelHover).fillOpacity;
                target.setStyle({ fillOpacity: Math.min(0.85, baseKec + 0.13), weight: 2.5 });
              },
              mouseout: (e) => {
                const target = e.target as L.Path;
                const isSel =
                  activeKecRef.current.toLowerCase() === kec.toLowerCase();
                target.setStyle({
                  ...kecFill(paintRef.current, kec, isSel),
                  weight: isSel ? 2.5 : 1.5,
                });
              },
              click: (e) => {
                L.DomEvent.stopPropagation(e);
                polyLayer.closeTooltip();
                skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
                onSelectKecamatanRef.current(
                  activeKecRef.current.toLowerCase() === kec.toLowerCase()
                    ? ''
                    : kec
                );
              },
            });
          },
        }
      ).addTo(layerGroup);
    }

    // Layer batas Desa/Kelurahan (hanya ditampilkan saat zoom >= 14 / skala <= 500m)
    if (desaFeatures.length > 0) {
      desaGeoJsonRef.current = L.geoJSON(
        {
          type: 'FeatureCollection',
          features: desaFeatures,
        } as GeoJSON.GeoJsonObject,
        {
          style: (feature) => {
            const desaName = feature?.properties?.name || '';
            const kecName = feature?.properties?.kecamatan || '';
            const isSelected =
              activeDesaRef.current.toLowerCase() === desaName.toLowerCase();
            return {
              className: BOUNDARY_CLASS,
              color: boundaryColors(themeRef.current).desa,
              weight: isSelected ? 2.5 : 1.4,
              dashArray: '3, 4',
              ...desaFill(paintRef.current, desaName, isSelected, kecName),
            };
          },
          onEachFeature: (feature, polyLayer) => {
            const desaName = feature?.properties?.name || '';
            const kecName = feature?.properties?.kecamatan || '';
            const kabName = feature?.properties?.kabupaten || '';

            polyLayer.bindTooltip(`<strong>Kel/Desa ${escapeHtml(desaName)}</strong>`, {
              sticky: true,
              direction: 'top',
            });

            polyLayer.on({
              mouseover: (e) => {
                const target = e.target as L.Path;
                const isSelHover = activeDesaRef.current.toLowerCase() === desaName.toLowerCase();
                const baseDesa = desaFill(paintRef.current, desaName, isSelHover, kecName).fillOpacity;
                target.setStyle({ fillOpacity: Math.min(0.85, baseDesa + 0.16), weight: 2.4 });
              },
              mouseout: (e) => {
                const target = e.target as L.Path;
                const isSel =
                  activeDesaRef.current.toLowerCase() === desaName.toLowerCase();
                target.setStyle({
                  ...desaFill(paintRef.current, desaName, isSel, kecName),
                  weight: isSel ? 2.5 : 1.4,
                });
              },
              click: (e) => {
                L.DomEvent.stopPropagation(e);
                polyLayer.closeTooltip();
                skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
                const nextDesa =
                  activeDesaRef.current.toLowerCase() === desaName.toLowerCase()
                    ? ''
                    : desaName;

                if (onSelectDesaRef.current) {
                  onSelectDesaRef.current(nextDesa, kecName, kabName);
                }
              },
            });
          },
        }
      ).addTo(desaGroup);
    }

    if (cityFeatures.length > 0) {
      cityGeoJsonRef.current = L.geoJSON(
        {
          type: 'FeatureCollection',
          features: cityFeatures,
        } as GeoJSON.GeoJsonObject,
        {
          interactive: false,
          style: {
            className: BOUNDARY_CLASS,
            color: boundaryColors(themeRef.current).city,
            weight: 2.5,
            dashArray: '9, 6',
            fill: false,
          },
        }
      ).addTo(layerGroup);
    }
  }, [boundaryData]);

  // 4. Tampilkan / sembunyikan layer batas Desa/Kelurahan berdasarkan zoom (<= 500 m = zoom >= 14)
  useEffect(() => {
    const map = mapRef.current;
    const desaGroup = desaLayerGroupRef.current;
    if (!map || !desaGroup) return;

    if (showDesaBoundaries) {
      if (!map.hasLayer(desaGroup)) {
        desaGroup.addTo(map);
      }
    } else if (map.hasLayer(desaGroup)) {
      map.removeLayer(desaGroup);
    }
  }, [showDesaBoundaries, boundaryData]);

  // 5. Update style & angka tooltip Kecamatan & Desa secara ringan
  useEffect(() => {
    const paintNow: PaintState = {
      level: paintLevel,
      kecScale,
      desaScale,
      kecCounts,
      desaCounts,
      activeKecamatan,
      activeDesa,
    };
    paintRef.current = paintNow;

    const outsideLabel = lang === 'en' ? 'outside active filter' : 'di luar filter aktif';
    const clickHint = lang === 'en' ? 'click to filter' : 'klik untuk filter';
    const incidentWord = lang === 'en' ? 'incidents' : 'kejadian';

    if (kecGeoJsonRef.current) {
      kecGeoJsonRef.current.setStyle((feature) => {
        const kec = feature?.properties?.kecamatan || '';
        const isSelected =
          activeKecamatan.toLowerCase() === kec.toLowerCase();
        return {
          className: BOUNDARY_CLASS,
          color: boundaryColors(theme).kec,
          weight: isSelected ? 2.5 : 1.5,
          dashArray: '5, 5',
          ...kecFill(paintNow, kec, isSelected),
        };
      });

      kecGeoJsonRef.current.eachLayer((subLayer) => {
        const feat = (subLayer as L.Layer & { feature?: GeoJSON.Feature })
          .feature;
        const kec = String(feat?.properties?.kecamatan || '');
        if (!kec) return;
        const count = kecCounts[kec.toLowerCase()] || 0;
        const inScope = isKecInScope(paintNow, kec);
        subLayer.setTooltipContent(
          inScope
            ? `<strong>Kec. ${escapeHtml(kec)}</strong><br/>${count} ${incidentWord} (${clickHint})`
            : `<strong>Kec. ${escapeHtml(kec)}</strong><br/><em>${outsideLabel}</em> (${clickHint})`
        );
      });
    }

    if (desaGeoJsonRef.current) {
      desaGeoJsonRef.current.setStyle((feature) => {
        const desaName = feature?.properties?.name || '';
        const kecName = feature?.properties?.kecamatan || '';
        const isSelected =
          activeDesa.toLowerCase() === desaName.toLowerCase();
        return {
          className: BOUNDARY_CLASS,
          color: boundaryColors(theme).desa,
          weight: isSelected ? 2.5 : 1.4,
          dashArray: '3, 4',
          ...desaFill(paintNow, desaName, isSelected, kecName),
        };
      });

      desaGeoJsonRef.current.eachLayer((subLayer) => {
        const feat = (subLayer as L.Layer & { feature?: GeoJSON.Feature })
          .feature;
        const desaName = String(feat?.properties?.name || '');
        const kecName = String(feat?.properties?.kecamatan || '');
        if (!desaName) return;
        const count = desaCounts[desaName.toLowerCase()] || 0;
        const inScope = isDesaInScope(paintNow, desaName, kecName);
        const subKec = kecName ? ` • Kec. ${escapeHtml(kecName)}` : '';
        subLayer.setTooltipContent(
          inScope
            ? `<strong>Kel/Desa ${escapeHtml(desaName)}</strong>${subKec}<br/>${count} ${incidentWord} (${clickHint})`
            : `<strong>Kel/Desa ${escapeHtml(desaName)}</strong>${subKec}<br/><em>${outsideLabel}</em> (${clickHint})`
        );
      });
    }

    if (cityGeoJsonRef.current) {
      cityGeoJsonRef.current.setStyle({
        className: BOUNDARY_CLASS,
        color: boundaryColors(theme).city,
        weight: 2.5,
        dashArray: '9, 6',
        fill: false,
      });
    }
  }, [theme, lang, activeKecamatan, activeDesa, kecCounts, desaCounts, paintLevel, kecScale, desaScale, boundaryData]);

  // 6. Fit bounds HANYA ketika filter berubah dari dropdown kiri
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const sig = mappableIncidents.map((i) => i.id).join('|');
    if (sig === lastDatasetSigRef.current) return;
    lastDatasetSigRef.current = sig;

    if (isInitialLoadRef.current) {
      isInitialLoadRef.current = false;
      return;
    }

    if (Date.now() < skipAutoFitUntilRef.current) {
      skipAutoFitUntilRef.current = 0;
      return;
    }

    if (mappableIncidents.length > 0) {
      const bounds: [number, number][] = mappableIncidents.map((i) => [
        i.lat,
        i.lng,
      ]);
      programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [mappableIncidents]);

  // 7. Render kelompok wilayah sesuai level zoom ATAU pin individu
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersMapRef.current = {};

    if (activeGroupLevel !== 'point') {
      const clusters = groupIncidentsByRegion(
        mappableIncidents,
        activeGroupLevel,
        regionCenters
      );

      // Khusus Kota Cirebon: tetap tampilkan pill 0 di level kecamatan & kel/desa jika tidak ada kejadian terfilter.
      const isKotaScope =
        !activeKabupaten || activeKabupaten.toLowerCase().includes('kota cirebon');
      if (boundaryData && isKotaScope) {
        if (activeGroupLevel === 'kecamatan') {
          const existingKec = new Set(
            clusters.map((c) => c.label.trim().toLowerCase())
          );
          boundaryData.features.forEach((feat) => {
            if (feat.properties.level !== 'kecamatan') return;
            const kecName = String(feat.properties.kecamatan || '').trim();
            const kecKey = kecName.toLowerCase();
            if (!kecName || existingKec.has(kecKey)) return;
            if (activeKecamatan && activeKecamatan.toLowerCase() !== kecKey) return;
            const center = regionCenters.kecamatan.get(kecKey);
            if (!center) return;
            existingKec.add(kecKey);
            clusters.push({
              id: `kecamatan-${kecName}||Kota Cirebon`,
              label: kecName,
              subLabel: 'Kota Cirebon',
              kecamatan: kecName,
              kabupaten: 'Kota Cirebon',
              lat: center[0],
              lng: center[1],
              items: [],
            });
          });
        } else if (activeGroupLevel === 'desa') {
          const existingDesa = new Set(
            clusters.map((c) => `${c.label.trim().toLowerCase()}||${(c.kecamatan || '').trim().toLowerCase()}`)
          );
          const existingDesaNoKec = new Set(
            clusters
              .filter((c) => !(c.kecamatan || '').trim())
              .map((c) => c.label.trim().toLowerCase())
          );
          boundaryData.features.forEach((feat) => {
            if (feat.properties.level !== 'desa') return;
            const desaName = String(feat.properties.name || '').trim();
            const kecName = String(feat.properties.kecamatan || '').trim();
            const desaKey = desaName.toLowerCase();
            const kecKey = kecName.toLowerCase();
            if (!desaName) return;
            if (existingDesa.has(`${desaKey}||${kecKey}`) || existingDesaNoKec.has(desaKey)) return;
            if (activeKecamatan && activeKecamatan.toLowerCase() !== kecKey) return;
            if (activeDesa && activeDesa.toLowerCase() !== desaKey) return;
            const center =
              regionCenters.desa.get(`${desaKey}||${kecKey}`) ||
              regionCenters.desaFallback.get(desaKey);
            if (!center) return;
            existingDesa.add(`${desaKey}||${kecKey}`);
            clusters.push({
              id: `desa-${desaName}||${kecName}||Kota Cirebon`,
              label: desaName,
              subLabel: kecName ? `${kecName}, Kota Cirebon` : 'Kota Cirebon',
              kecamatan: kecName,
              kabupaten: 'Kota Cirebon',
              lat: center[0],
              lng: center[1],
              items: [],
            });
          });
        }
      }

      // Warna pill = kelas jumlah di level yang sama dengan poligon (satu skala, satu warna per wilayah).
      const pillScale =
        colorByCount && activeGroupLevel === 'kecamatan'
          ? kecScale
          : colorByCount && activeGroupLevel === 'desa'
            ? desaScale
            : null;

      clusters.forEach((cluster) => {
        const count = cluster.items.length;
        const containsSelected = cluster.items.some(
          (it) => it.id === selectedId
        );
        const pillVars =
          pillScale && count === 0
            ? `--pill-bg:${ZERO_FILL};--pill-fg:#0f172a;`
            : pillScale && pillScale.classOf(count) >= 0
              ? `--pill-bg:${pillScale.colorFor(count)};--pill-fg:${pillScale.textColorFor(count)};`
              : '';

        const icon = L.divIcon({
          html: `
            <div class="region-cluster-pill ${
              containsSelected ? 'region-cluster-pill--selected' : ''
            } ${compactPills ? 'region-cluster-pill--compact' : ''}" style="${pillVars}">
              <span class="region-cluster-count">${count}</span>
              <span class="region-cluster-name">${escapeHtml(cluster.label)}</span>
            </div>
          `,
          className: 'region-cluster-wrapper',
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const clusterMarker = L.marker([cluster.lat, cluster.lng], {
          icon,
          zIndexOffset: containsSelected ? 2000 : count * 5,
        });

        const tooltipSub = cluster.subLabel
          ? `<br/><span style="opacity:0.8;font-size:11px;">${escapeHtml(
              cluster.subLabel
            )}</span>`
          : '';
        const nextHint =
          activeGroupLevel === 'kabupaten'
            ? 'Klik untuk filter & lihat Kecamatan'
            : activeGroupLevel === 'kecamatan'
              ? 'Klik untuk filter & lihat Kel/Desa'
              : 'Klik untuk filter & perbesar titik insiden';

        clusterMarker.bindTooltip(
          `<strong>${escapeHtml(cluster.label)}</strong>${tooltipSub}<br/>${count} kejadian • ${nextHint}`,
          { direction: 'top', offset: [0, -18] }
        );

        clusterMarker.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          clusterMarker.closeTooltip();

          const groupBounds =
            cluster.items.length > 0
              ? L.latLngBounds(
                  cluster.items.map((it) => [it.lat, it.lng] as [number, number])
                )
              : null;
          const targetCenter = groupBounds
            ? groupBounds.getCenter()
            : L.latLng(cluster.lat, cluster.lng);

          // Klik tingkat Kota/Kab -> otomatis isi filter Kota/Kab + zoom ke Kecamatan
          if (activeGroupLevel === 'kabupaten') {
            if (
              cluster.label !== 'Wilayah Lainnya' &&
              onSelectKabupatenRef.current
            ) {
              skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
              onSelectKabupatenRef.current(cluster.label);
            }
            programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
            map.flyTo(targetCenter, KECAMATAN_ZOOM, {
              duration: 0.55,
            });
            return;
          }

          // Klik tingkat Kecamatan -> otomatis isi filter Kecamatan + zoom ke Kel/Desa (500 m)
          if (activeGroupLevel === 'kecamatan') {
            if (cluster.label !== 'Kec. Tidak Tercatat') {
              skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
              onSelectKecamatanRef.current(cluster.label);
            }
            // Level menempel: zoom out dari sini tetap menampilkan Kel/Desa (bukan balik ke Kecamatan).
            setGroupMode('desa');
            programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
            map.flyTo(targetCenter, DESA_ZOOM, {
              duration: 0.55,
            });
            return;
          }

          // Klik tingkat Kel/Desa -> otomatis isi filter Kel/Desa + zoom ke titik individual
          if (
            cluster.label !== 'Kel/Desa Tidak Tercatat' &&
            onSelectDesaRef.current
          ) {
            skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
            onSelectDesaRef.current(
              cluster.label,
              cluster.kecamatan,
              cluster.kabupaten
            );
          }

          if (cluster.items.length === 1) {
            const singleItem = cluster.items[0];
            const safeCenter = getDrawerSafeCenter(
              map,
              L.latLng(singleItem.lat, singleItem.lng),
              POINT_MIN_ZOOM
            );
            programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
            map.flyTo(safeCenter, POINT_MIN_ZOOM, { duration: 0.55 });
            onSelectIncidentRef.current(singleItem);
            return;
          }

          const boundsZoom = groupBounds
            ? map.getBoundsZoom(groupBounds, false, L.point(60, 60))
            : POINT_MIN_ZOOM;
          const nextZoom = Math.min(Math.max(boundsZoom, POINT_MIN_ZOOM), 17);
          programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
          map.flyTo(targetCenter, nextZoom, { duration: 0.55 });
        });

        clusterMarker.addTo(layer);
      });

      return;
    }

    // Mode pin individu
    const radii = getMarkerRadii();
    const ring = getSelectedRing(theme);
    mappableIncidents.forEach((item) => {
      const isSel = selectedId === item.id;
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: isSel ? radii.selected : radii.base,
        fillColor: isSel ? PIN_SELECTED_COLOR : PIN_COLOR,
        color: isSel ? ring : '#ffffff',
        weight: isSel ? 3 : 2,
        opacity: 1,
        fillOpacity: isSel ? 1 : 0.92,
      });

      marker.bindTooltip(`${escapeHtml(item.objek)} • ${escapeHtml(item.tanggalFormatted)}`, {
        direction: 'top',
        offset: [0, -6],
      });

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        marker.closeTooltip();
        onSelectIncidentRef.current(item);
      });

      marker.addTo(layer);
      if (isSel) marker.bringToFront();
      markersMapRef.current[item.id] = marker;
    });
  }, [mappableIncidents, activeGroupLevel, selectedId, theme, colorByCount, kecScale, desaScale, compactPills, regionCenters, boundaryData, activeKabupaten, activeKecamatan, activeDesa]);

  // 8. Pastikan pin terpilih terlihat jelas (tidak ketutup drawer kanan / bottom sheet)
  useEffect(() => {
    const radii = getMarkerRadii();
    const ring = getSelectedRing(themeRef.current);
    Object.entries(markersMapRef.current).forEach(([id, marker]) => {
      const isSelected = selectedIncident?.id === id;
      marker.setStyle({
        radius: isSelected ? radii.selected : radii.base,
        fillColor: isSelected ? PIN_SELECTED_COLOR : PIN_COLOR,
        color: isSelected ? ring : '#ffffff',
        weight: isSelected ? 3 : 2,
        fillOpacity: isSelected ? 1 : 0.92,
      });
      if (isSelected) marker.bringToFront();
    });

    const map = mapRef.current;
    if (
      !map ||
      !selectedIncident ||
      !selectedIncident.isInServiceArea ||
      selectedIncident.lat === null ||
      selectedIncident.lng === null
    ) {
      return;
    }

    const targetLatLng = L.latLng(selectedIncident.lat, selectedIncident.lng);
    const isHiddenInsideCluster =
      clusterEnabled && map.getZoom() < POINT_MIN_ZOOM;

    const point = map.latLngToContainerPoint(targetLatLng);
    const size = map.getSize();
    const viewportWidth =
      typeof window !== 'undefined' ? window.innerWidth : size.x;
    const isMobileOrTablet = viewportWidth < MOBILE_BREAKPOINT;

    const isCoveredByDrawer = isMobileOrTablet
      ? point.y > size.y - MOBILE_SHEET_COVER_PX
      : point.x > size.x - 390;
    const isOutOfView = !map.getBounds().contains(targetLatLng);

    if (isHiddenInsideCluster || isOutOfView) {
      const targetZoom = Math.max(map.getZoom(), POINT_MIN_ZOOM);
      const safeCenter = getDrawerSafeCenter(map, targetLatLng, targetZoom);
      programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
      map.flyTo(safeCenter, targetZoom, { duration: 0.55 });
    } else if (isCoveredByDrawer) {
      map.panBy(
        isMobileOrTablet
          ? L.point(0, MOBILE_SHEET_PAN_PX)
          : L.point(DESKTOP_DRAWER_OFFSET_PX, 0),
        {
          animate: true,
          duration: 0.35,
        }
      );
    }
  }, [selectedIncident, clusterEnabled]);

  // 9. Zoom-in tajam level 16 saat klik kartu spesifik
  useEffect(() => {
    const map = mapRef.current;
    if (
      !map ||
      !focusRequest ||
      !focusRequest.incident.isInServiceArea ||
      focusRequest.incident.lat === null ||
      focusRequest.incident.lng === null
    ) {
      return;
    }

    const targetZoom = 16;
    const targetLatLng = L.latLng(
      focusRequest.incident.lat,
      focusRequest.incident.lng
    );
    const safeCenter = getDrawerSafeCenter(map, targetLatLng, targetZoom);
    programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
    map.flyTo(safeCenter, targetZoom, { duration: 0.65 });
  }, [focusRequest]);

  // 10. Saat Reset Filter diklik -> kembalikan kamera ke pusat Cirebon zoom 12 (skala 3 km)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !resetViewNonce) return;

    setGroupMode('auto');
    programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
    map.flyTo(
      [
        DASHBOARD_CONFIG.serviceArea.centerLat,
        DASHBOARD_CONFIG.serviceArea.centerLng,
      ],
      INITIAL_CITY_ZOOM,
      { duration: 0.6 }
    );
  }, [resetViewNonce]);

  const levelLabelFor = (lvl: AdminGroupLevel) => {
    switch (lvl) {
      case 'kabupaten':
        return t.levelKab;
      case 'kecamatan':
        return t.levelKec;
      case 'desa':
        return t.levelDesa;
      case 'point':
        return t.levelPoint;
    }
  };

  const levelTriggerText =
    groupMode === 'auto'
      ? `${levelLabelFor(activeGroupLevel)} (${t.autoTag})`
      : levelLabelFor(groupMode);

  const menuOptions: { id: GroupMode; label: string; hint?: string }[] = [
    { id: 'auto', label: t.levelAuto, hint: t.levelAutoHint },
    { id: 'kecamatan', label: t.levelKec },
    { id: 'desa', label: t.levelDesa },
    { id: 'point', label: t.levelPoint },
  ];

  return (
    <>
      <div
        ref={containerRef}
        className={`map-canvas ${
          labelMode === 'count'
            ? 'map-canvas--labels-count'
            : labelMode === 'hide'
              ? 'map-canvas--labels-hide'
              : ''
        }`}
      />

      <div className="map-top-controls">
        <div className="level-dropdown-wrap" ref={levelMenuRef}>
          <button
            type="button"
            className="level-trigger"
            aria-haspopup="menu"
            aria-expanded={levelMenuOpen}
            aria-label={t.levelMenuAria}
            onClick={() => {
              setLevelMenuOpen((open) => !open);
              setLayerMenuOpen(false);
              setLabelMenuOpen(false);
            }}
          >
            <span>{levelTriggerText}</span>
            <span aria-hidden="true">▾</span>
          </button>

          {levelMenuOpen && (
            <div className="level-menu" role="menu" aria-label={t.levelMenuAria}>
              {menuOptions.map((opt) => {
                const selected = groupMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    className={`level-opt ${selected ? 'level-opt--selected' : ''}`}
                    onClick={() => {
                      setGroupMode(opt.id);
                      setLevelMenuOpen(false);
                    }}
                  >
                    <span>{opt.label}</span>
                    {opt.hint && <small>{opt.hint}</small>}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="level-dropdown-wrap" ref={layerMenuRef}>
          <button
            type="button"
            className="level-trigger"
            aria-haspopup="menu"
            aria-expanded={layerMenuOpen}
            aria-label={lang === 'en' ? 'Choose visual layer' : 'Pilih tampilan visual peta'}
            onClick={() => {
              setLayerMenuOpen((open) => !open);
              setLevelMenuOpen(false);
              setLabelMenuOpen(false);
            }}
          >
            <span>
              {layerMode === 'choropleth'
                ? lang === 'en'
                  ? 'Layer: Color'
                  : 'Tampilan: Warna'
                : layerMode === 'heatmap'
                  ? lang === 'en'
                    ? 'Layer: Heatmap'
                    : 'Tampilan: Heatmap'
                  : lang === 'en'
                    ? 'Layer: Plain'
                    : 'Tampilan: Polos'}
            </span>
            <span aria-hidden="true">▾</span>
          </button>

          {layerMenuOpen && (
            <div
              className="level-menu"
              role="menu"
              aria-label={lang === 'en' ? 'Map visual layer' : 'Tampilan visual peta'}
            >
              {[
                {
                  id: 'choropleth' as const,
                  label: lang === 'en' ? 'Region Color' : 'Warna Wilayah',
                  hint: lang === 'en' ? 'Count' : 'Per jumlah',
                },
                {
                  id: 'heatmap' as const,
                  label: 'Heatmap',
                  hint: lang === 'en' ? 'Density' : 'Kepadatan',
                },
                {
                  id: 'none' as const,
                  label: lang === 'en' ? 'Plain' : 'Polos',
                  hint: lang === 'en' ? 'No fill' : 'Tanpa warna',
                },
              ].map((opt) => {
                const selected = layerMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    className={`level-opt ${selected ? 'level-opt--selected' : ''}`}
                    onClick={() => {
                      setLayerMode(opt.id);
                      setLayerMenuOpen(false);
                    }}
                  >
                    <span>{opt.label}</span>
                    <small>{opt.hint}</small>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="level-dropdown-wrap" ref={labelMenuRef}>
          <button
            type="button"
            className="level-trigger"
            aria-haspopup="menu"
            aria-expanded={labelMenuOpen}
            aria-label={lang === 'en' ? 'Choose area label display' : 'Pilih tampilan label wilayah'}
            onClick={() => {
              setLabelMenuOpen((open) => !open);
              setLevelMenuOpen(false);
              setLayerMenuOpen(false);
            }}
          >
            <span>
              Label:{' '}
              {labelMode === 'full'
                ? 'Full'
                : labelMode === 'count'
                  ? lang === 'en'
                    ? 'Number'
                    : 'Angka'
                  : 'Hide'}
            </span>
            <span aria-hidden="true">▾</span>
          </button>

          {labelMenuOpen && (
            <div
              className="level-menu"
              role="menu"
              aria-label={lang === 'en' ? 'Area label display' : 'Tampilan label wilayah'}
            >
              {[
                {
                  id: 'full' as const,
                  label: 'Full',
                  hint: lang === 'en' ? 'Number + name' : 'Angka + nama',
                },
                {
                  id: 'count' as const,
                  label: lang === 'en' ? 'Number' : 'Angka',
                  hint: lang === 'en' ? 'Number only' : 'Angka saja',
                },
                {
                  id: 'hide' as const,
                  label: 'Hide',
                  hint: lang === 'en' ? 'Hidden' : 'Sembunyikan',
                },
              ].map((opt) => {
                const selected = labelMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    className={`level-opt ${selected ? 'level-opt--selected' : ''}`}
                    onClick={() => {
                      setLabelMode(opt.id);
                      setLabelMenuOpen(false);
                    }}
                  >
                    <span>{opt.label}</span>
                    <small>{opt.hint}</small>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {(activeDesa || activeKecamatan || activeKabupaten) && (() => {
          const isKota =
            !activeKabupaten || activeKabupaten.toLowerCase().includes('kota cirebon');
          const desaPrefix = isKota ? 'Kel.' : 'Desa';
          const scopeLabel = activeDesa
            ? `${desaPrefix} ${activeDesa}${activeKecamatan ? ` · Kec. ${activeKecamatan}` : ''}`
            : activeKecamatan
              ? `Kec. ${activeKecamatan}`
              : activeKabupaten;
          const handleClearScope = () => {
            if (activeDesa) {
              onSelectDesa?.('');
            } else if (activeKecamatan) {
              onSelectKecamatan('');
            } else {
              onSelectKabupaten?.('');
            }
          };

          return (
            <div
              className="map-scope-badge"
              role="status"
              aria-label={
                lang === 'en'
                  ? `Active area: ${scopeLabel}, ${incidents.length} incidents`
                  : `Wilayah aktif: ${scopeLabel}, ${incidents.length} kejadian`
              }
            >
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
                <circle cx="12" cy="9.5" r="2.5" />
              </svg>
              <span className="map-scope-name">{scopeLabel}</span>
              <span className="map-scope-count">
                {incidents.length} {lang === 'en' ? 'inc.' : 'kej.'}
              </span>
              <button
                type="button"
                className="map-scope-clear"
                onClick={handleClearScope}
                aria-label={
                  lang === 'en'
                    ? `Clear filter ${scopeLabel}`
                    : `Lepas filter ${scopeLabel}`
                }
                title={
                  lang === 'en'
                    ? 'Step out of this area filter'
                    : 'Lepas filter wilayah aktif'
                }
              >
                ×
              </button>
            </div>
          );
        })()}
      </div>

      <div className="map-legend" aria-hidden="true">
        <span className="map-legend-item">
          <span className="map-dot" style={{ backgroundColor: PIN_COLOR }} /> {t.legendPin}
        </span>
        <span className="map-legend-item">
          <span
            className="map-dot map-dot--selected"
            style={{ backgroundColor: PIN_SELECTED_COLOR }}
          />{' '}
          {t.legendSelected}
        </span>
        <span className="map-legend-item">
          <span
            className="map-dash-line"
            style={{ borderTop: `2px dashed ${boundaryColors(theme).city}` }}
          />{' '}
          {t.legendCity}
        </span>
        <span className="map-legend-item">
          <span
            className="map-dash-line"
            style={{ borderTop: `2px dashed ${boundaryColors(theme).kec}` }}
          />{' '}
          {t.legendKec}
        </span>
        {showDesaBoundaries && (
          <span className="map-legend-item">
            <span
              className="map-dash-line"
              style={{ borderTop: `2px dashed ${boundaryColors(theme).desa}` }}
            />{' '}
            {t.legendDesa}
          </span>
        )}
        {paintLevel && activeScale && activeScale.classes.length > 0 && (
          <span className="map-legend-item map-legend-scale">
            <span className="map-legend-title">
              {activeGroupLevel === 'kabupaten'
                ? lang === 'en'
                  ? 'Incidents per district (polygons)'
                  : 'Jumlah kejadian per kecamatan (poligon)'
                : lang === 'en'
                  ? `Incidents per ${paintLevel === 'desa' ? 'village' : 'district'}`
                  : `Jumlah kejadian per ${paintLevel === 'desa' ? 'kel/desa' : 'kecamatan'}`}
            </span>
            {activeScale.classes.map((k) => (
              <span key={k.label} className="map-legend-chip">
                <span className="map-swatch" style={{ backgroundColor: k.color }} />
                {k.label}
              </span>
            ))}
            <span className="map-legend-chip">
              <span className="map-swatch" style={{ backgroundColor: ZERO_FILL }} />0
            </span>
          </span>
        )}
        {showHeatmap && (
          <span className="map-legend-item map-legend-heat">
            <span className="map-legend-title">
              {lang === 'en' ? 'Heat density' : 'Kepadatan'}
            </span>
            <span>{lang === 'en' ? 'Low' : 'Rendah'}</span>
            <span className="map-heat-bar" />
            <span>{lang === 'en' ? 'High' : 'Tinggi'}</span>
          </span>
        )}
        <span className="map-legend-note">
          {lang === 'en'
            ? 'Polygons: Kota Cirebon only (Kab. Cirebon = BKO)'
            : 'Poligon: khusus Kota Cirebon (Kab. Cirebon = BKO)'}
        </span>
      </div>
    </>
  );
}