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

interface IncidentMapProps {
  incidents: IncidentItem[];
  selectedIncident: IncidentItem | null;
  focusRequest?: { incident: IncidentItem; nonce: number } | null;
  resetViewNonce?: number;
  activeKabupaten?: string;
  activeKecamatan: string;
  activeDesa?: string;
  theme: 'dark' | 'light';
  onSelectIncident: (item: IncidentItem) => void;
  onSelectKecamatan: (kecamatan: string) => void;
  onSelectKabupaten?: (kabupaten: string) => void;
  onSelectDesa?: (desa: string, kecamatan?: string, kabupaten?: string) => void;
  onZoomOutClearFilter?: (level: 'desa' | 'kecamatan' | 'kabupaten') => void;
}

type AdminGroupLevel = 'kabupaten' | 'kecamatan' | 'desa' | 'point';
type GroupMode = 'auto' | AdminGroupLevel;
type HeatTier = 0 | 1 | 2 | 3 | 4;

const INITIAL_CITY_ZOOM = 12; // Skala 3 km = tingkat Kota/Kab
const KECAMATAN_ZOOM = 13;    // Skala 1 km = tingkat Kecamatan
const DESA_ZOOM = 14;         // Skala 500 m = tingkat Kel/Desa
const POINT_MIN_ZOOM = 15;    // Zoom >= 15 pecah jadi pin individual
const RESET_REGION_ZOOM = 10; // Zoom-out sangat jauh baru melepas filter wilayah

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const MOBILE_BREAKPOINT = 1024;
const DESKTOP_DRAWER_OFFSET_PX = 186;

const PROGRAMMATIC_WINDOW_MS = 1500;
const SKIP_AUTOFIT_WINDOW_MS = 1500;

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

const LEVEL_RANK: Record<AdminGroupLevel, number> = {
  kabupaten: 0,
  kecamatan: 1,
  desa: 2,
  point: 3,
};

function getGroupLevelByZoom(zoom: number): AdminGroupLevel {
  if (zoom <= 12) return 'kabupaten';
  if (zoom === 13) return 'kecamatan';
  if (zoom === 14) return 'desa';
  return 'point';
}

/**
 * Di mode Auto, pengelompokan mengikuti zoom NAMUN sadar filter aktif:
 * - Jika Kecamatan dipilih -> minimal dikunci di Kel/Desa (zoom-out tetap menampilkan seluruh kelurahan di kecamatan tsb).
 * - Jika Kota/Kab dipilih -> minimal dikunci di Kecamatan.
 */
function resolveEffectiveGroupLevel(
  mode: GroupMode,
  zoom: number,
  activeKabupaten: string,
  activeKecamatan: string,
  activeDesa: string
): AdminGroupLevel {
  if (mode !== 'auto') return mode;

  const zoomLevel = getGroupLevelByZoom(zoom);
  let minLevel: AdminGroupLevel = 'kabupaten';
  if (activeDesa) minLevel = 'point';
  else if (activeKecamatan) minLevel = 'desa';
  else if (activeKabupaten) minLevel = 'kecamatan';

  return LEVEL_RANK[zoomLevel] >= LEVEL_RANK[minLevel] ? zoomLevel : minLevel;
}

/** Skala 5 tingkat (0 = Nihil, 1 = Sedikit, 2 = Sedang, 3 = Banyak, 4 = Terbanyak). */
function getHeatTier(count: number, maxCount: number): HeatTier {
  if (count <= 0 || maxCount <= 0) return 0;
  const ratio = count / maxCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

function getPolygonHeatStyle(
  tier: HeatTier,
  isSelected: boolean,
  theme: 'dark' | 'light',
  level: 'kecamatan' | 'desa'
): L.PathOptions {
  const isDark = theme === 'dark';

  const fillColors: Record<HeatTier, string> = {
    0: isDark ? '#475569' : '#94a3b8',
    1: isDark ? '#facc15' : '#eab308', // Sedikit (Kuning)
    2: isDark ? '#fb923c' : '#f97316', // Sedang (Oranye)
    3: isDark ? '#f87171' : '#ef4444', // Banyak (Merah Terang)
    4: isDark ? '#dc2626' : '#b91c1c', // Terbanyak (Merah Pekat)
  };

  const fillOpacities: Record<HeatTier, number> = {
    0: isDark ? 0.06 : 0.04,
    1: isDark ? 0.24 : 0.2,
    2: isDark ? 0.32 : 0.28,
    3: isDark ? 0.4 : 0.36,
    4: isDark ? 0.5 : 0.45,
  };

  const baseStroke =
    level === 'desa'
      ? isDark
        ? '#34d399'
        : '#047857'
      : isDark
        ? '#38bdf8'
        : '#0369a1';

  const selectedStroke = isDark ? '#38bdf8' : '#1d4ed8';

  return {
    color: isSelected ? selectedStroke : tier > 0 ? fillColors[tier] : baseStroke,
    weight: isSelected ? 3 : level === 'desa' ? 1.4 : 1.6,
    dashArray: isSelected ? undefined : level === 'desa' ? '3, 4' : '5, 5',
    fillColor: fillColors[tier],
    fillOpacity: isSelected ? Math.max(fillOpacities[tier], 0.24) : fillOpacities[tier],
  };
}

function getMarkerRadii(): { base: number; selected: number } {
  const coarse =
    typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  return coarse ? { base: 10, selected: 13 } : { base: 7, selected: 10 };
}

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

function getSpreadLatLng(
  items: MappableIncident[]
): Map<string, [number, number]> {
  const buckets = new Map<string, MappableIncident[]>();
  items.forEach((item) => {
    const key = `${item.lat.toFixed(6)},${item.lng.toFixed(6)}`;
    const list = buckets.get(key) || [];
    list.push(item);
    buckets.set(key, list);
  });

  const coords = new Map<string, [number, number]>();
  buckets.forEach((group) => {
    if (group.length === 1) {
      coords.set(group[0].id, [group[0].lat, group[0].lng]);
      return;
    }
    const radiusDeg = 0.00014;
    group.forEach((item, idx) => {
      const angle = (2 * Math.PI * idx) / group.length;
      coords.set(item.id, [
        item.lat + radiusDeg * Math.sin(angle),
        item.lng + radiusDeg * Math.cos(angle),
      ]);
    });
  });

  return coords;
}

function groupIncidentsByRegion(
  items: MappableIncident[],
  level: Exclude<AdminGroupLevel, 'point'>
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
      if (normKab === 'kota cirebon') {
        centerLat = -6.7185;
        centerLng = 108.5565;
      } else if (normKab === 'kabupaten cirebon' || normKab === 'kab. cirebon') {
        centerLat = -6.7615;
        centerLng = 108.4795;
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

const MODE_OPTIONS: { id: GroupMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'kabupaten', label: 'Kota/Kab' },
  { id: 'kecamatan', label: 'Kecamatan' },
  { id: 'desa', label: 'Kel/Desa' },
  { id: 'point', label: 'Titik' },
];

export default function IncidentMap({
  incidents,
  selectedIncident,
  focusRequest,
  resetViewNonce = 0,
  activeKabupaten = '',
  activeKecamatan,
  activeDesa = '',
  theme,
  onSelectIncident,
  onSelectKecamatan,
  onSelectKabupaten,
  onSelectDesa,
  onZoomOutClearFilter,
}: IncidentMapProps) {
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

  const [boundaryData, setBoundaryData] =
    useState<AdminBoundaryCollection | null>(null);
const autoTriggerKey = `${resetViewNonce}:${focusRequest?.nonce ?? 0}:${selectedIncident?.id ?? ''}`;
  const [modeState, setModeState] = useState<{
    mode: GroupMode;
    triggerKey: string;
  }>({
    mode: 'auto',
    triggerKey: autoTriggerKey,
  });

  const groupMode: GroupMode =
    modeState.triggerKey === autoTriggerKey ? modeState.mode : 'auto';

  const setGroupMode = (nextMode: GroupMode) => {
    setModeState({ mode: nextMode, triggerKey: autoTriggerKey });
  };  const [currentZoom, setCurrentZoom] = useState(INITIAL_CITY_ZOOM);

  const onSelectIncidentRef = useRef(onSelectIncident);
  const onSelectKecamatanRef = useRef(onSelectKecamatan);
  const onSelectKabupatenRef = useRef(onSelectKabupaten);
  const onSelectDesaRef = useRef(onSelectDesa);
  const onZoomOutClearFilterRef = useRef(onZoomOutClearFilter);
  const activeKabRef = useRef(activeKabupaten);
  const activeKecRef = useRef(activeKecamatan);
  const activeDesaRef = useRef(activeDesa);
  const kecStyleMapRef = useRef<Record<string, L.PathOptions>>({});
  const desaStyleMapRef = useRef<Record<string, L.PathOptions>>({});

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
  }, [
    theme,
    onSelectIncident,
    onSelectKecamatan,
    onSelectKabupaten,
    onSelectDesa,
    onZoomOutClearFilter,
    activeKabupaten,
    activeKecamatan,
    activeDesa,
  ]);

  const selectedId = selectedIncident?.id || null;

  const activeGroupLevel: AdminGroupLevel = resolveEffectiveGroupLevel(
    groupMode,
    currentZoom,
    activeKabupaten,
    activeKecamatan,
    activeDesa
  );

  // Tampilkan batas Kel/Desa baik saat zoom dekat (>= 14) MAUPUN saat mode Kel/Desa dipilih
  const showDesaBoundaries =
    activeGroupLevel === 'desa' || currentZoom >= DESA_ZOOM;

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

  const maxKecCount = useMemo(() => {
    const vals = Object.values(kecCounts);
    return vals.length > 0 ? Math.max(...vals) : 0;
  }, [kecCounts]);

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

  const maxDesaCount = useMemo(() => {
    const vals = Object.values(desaCounts);
    return vals.length > 0 ? Math.max(...vals) : 0;
  }, [desaCounts]);

  // 1. Inisialisasi peta di zoom 12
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
    desaLayerGroupRef.current = L.layerGroup();
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setCurrentZoom(map.getZoom());
    prevZoomRef.current = map.getZoom();

    const handleZoomEnd = () => {
      const nextZoom = map.getZoom();
      const prevZoom = prevZoomRef.current;
      prevZoomRef.current = nextZoom;
      setCurrentZoom(nextZoom);

      if (Date.now() < programmaticUntilRef.current) {
        programmaticUntilRef.current = 0;
        return;
      }

      // Zoom-out ringan TIDAK menghapus filter aktif agar user bebas memperluas tampilan
      // satu kecamatan/desa. Filter wilayah hanya lepas otomatis jika zoom-out sangat jauh (<= 10).
      if (
        nextZoom < prevZoom &&
        nextZoom <= RESET_REGION_ZOOM &&
        onZoomOutClearFilterRef.current
      ) {
        if (
          activeKabRef.current ||
          activeKecRef.current ||
          activeDesaRef.current
        ) {
          skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
          onZoomOutClearFilterRef.current('kabupaten');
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
    };
  }, []);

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
            const kec = String(feature?.properties?.kecamatan || '').toLowerCase();
            return (
              kecStyleMapRef.current[kec] ||
              getPolygonHeatStyle(0, false, themeRef.current, 'kecamatan')
            );
          },
          onEachFeature: (feature, polyLayer) => {
            const kec = String(feature?.properties?.kecamatan || '');
            polyLayer.bindTooltip(`<strong>Kec. ${escapeHtml(kec)}</strong>`, {
              sticky: true,
              direction: 'top',
            });

            polyLayer.on({
              mouseover: (e) => {
                const target = e.target as L.Path;
                const baseStyle =
                  kecStyleMapRef.current[kec.toLowerCase()] ||
                  getPolygonHeatStyle(0, false, themeRef.current, 'kecamatan');
                target.setStyle({
                  fillOpacity: Math.min((baseStyle.fillOpacity ?? 0.1) + 0.14, 0.72),
                  weight: 2.8,
                });
              },
              mouseout: (e) => {
                const target = e.target as L.Path;
                const baseStyle =
                  kecStyleMapRef.current[kec.toLowerCase()] ||
                  getPolygonHeatStyle(0, false, themeRef.current, 'kecamatan');
                target.setStyle(baseStyle);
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

    if (desaFeatures.length > 0) {
      desaGeoJsonRef.current = L.geoJSON(
        {
          type: 'FeatureCollection',
          features: desaFeatures,
        } as GeoJSON.GeoJsonObject,
        {
          style: (feature) => {
            const desaName = String(feature?.properties?.name || '').toLowerCase();
            return (
              desaStyleMapRef.current[desaName] ||
              getPolygonHeatStyle(0, false, themeRef.current, 'desa')
            );
          },
          onEachFeature: (feature, polyLayer) => {
            const desaName = String(feature?.properties?.name || '');
            const kecName = String(feature?.properties?.kecamatan || '');
            const kabName = String(feature?.properties?.kabupaten || '');

            polyLayer.bindTooltip(`<strong>Kel/Desa ${escapeHtml(desaName)}</strong>`, {
              sticky: true,
              direction: 'top',
            });

            polyLayer.on({
              mouseover: (e) => {
                const target = e.target as L.Path;
                const baseStyle =
                  desaStyleMapRef.current[desaName.toLowerCase()] ||
                  getPolygonHeatStyle(0, false, themeRef.current, 'desa');
                target.setStyle({
                  fillOpacity: Math.min((baseStyle.fillOpacity ?? 0.12) + 0.16, 0.75),
                  weight: 2.6,
                });
              },
              mouseout: (e) => {
                const target = e.target as L.Path;
                const baseStyle =
                  desaStyleMapRef.current[desaName.toLowerCase()] ||
                  getPolygonHeatStyle(0, false, themeRef.current, 'desa');
                target.setStyle(baseStyle);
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
            color: themeRef.current === 'dark' ? '#f87171' : '#dc2626',
            weight: 2.5,
            dashArray: '9, 6',
            fill: false,
          },
        }
      ).addTo(layerGroup);
    }
  }, [boundaryData]);

  // 4. Tampilkan / sembunyikan layer batas Desa/Kelurahan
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

  // 5. Update choropleth gradasi warna & tooltip Kecamatan + Kel/Desa
  useEffect(() => {
    const nextKecStyles: Record<string, L.PathOptions> = {};
    const nextDesaStyles: Record<string, L.PathOptions> = {};

    if (kecGeoJsonRef.current) {
      kecGeoJsonRef.current.eachLayer((subLayer) => {
        const feat = (subLayer as L.Layer & { feature?: GeoJSON.Feature })
          .feature;
        const kec = String(feat?.properties?.kecamatan || '');
        if (!kec) return;
        const key = kec.toLowerCase();
        const count = kecCounts[key] || 0;
        const isSelected = activeKecamatan.toLowerCase() === key;
        const tier = getHeatTier(count, maxKecCount);
        const style = getPolygonHeatStyle(tier, isSelected, theme, 'kecamatan');
        nextKecStyles[key] = style;

        (subLayer as L.Path).setStyle(style);
        subLayer.setTooltipContent(
          `<strong>Kec. ${escapeHtml(kec)}</strong><br/>${count} kejadian (klik untuk filter)`
        );
      });
    }

    if (desaGeoJsonRef.current) {
      desaGeoJsonRef.current.eachLayer((subLayer) => {
        const feat = (subLayer as L.Layer & { feature?: GeoJSON.Feature })
          .feature;
        const desaName = String(feat?.properties?.name || '');
        const kecName = String(feat?.properties?.kecamatan || '');
        if (!desaName) return;
        const key = desaName.toLowerCase();
        const count = desaCounts[key] || 0;
        const isSelected = activeDesa.toLowerCase() === key;
        const tier = getHeatTier(count, maxDesaCount);
        const style = getPolygonHeatStyle(tier, isSelected, theme, 'desa');
        nextDesaStyles[key] = style;

        (subLayer as L.Path).setStyle(style);
        const subKec = kecName ? ` • Kec. ${escapeHtml(kecName)}` : '';
        subLayer.setTooltipContent(
          `<strong>Kel/Desa ${escapeHtml(desaName)}</strong>${subKec}<br/>${count} kejadian (klik untuk filter)`
        );
      });
    }

    kecStyleMapRef.current = nextKecStyles;
    desaStyleMapRef.current = nextDesaStyles;

    if (cityGeoJsonRef.current) {
      cityGeoJsonRef.current.setStyle({
        color: theme === 'dark' ? '#f87171' : '#dc2626',
        weight: 2.5,
        dashArray: '9, 6',
        fill: false,
      });
    }
  }, [
    theme,
    activeKecamatan,
    activeDesa,
    kecCounts,
    maxKecCount,
    desaCounts,
    maxDesaCount,
    boundaryData,
  ]);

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

  // 7. Render kelompok wilayah (dengan gradasi warna terbanyak -> tersedikit) ATAU pin individu
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersMapRef.current = {};

    if (activeGroupLevel !== 'point') {
      const clusters = groupIncidentsByRegion(
        mappableIncidents,
        activeGroupLevel
      );
      const maxClusterCount = clusters[0]?.items.length || 0;

      clusters.forEach((cluster) => {
        const count = cluster.items.length;
        const tier = getHeatTier(count, maxClusterCount);
        const containsSelected = cluster.items.some(
          (it) => it.id === selectedId
        );

        const icon = L.divIcon({
          html: `
            <div class="region-cluster-pill ${
              containsSelected ? 'region-cluster-pill--selected' : ''
            }">
              <span class="region-cluster-count region-cluster-count--t${tier}">${count}</span>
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

          const groupBounds = L.latLngBounds(
            cluster.items.map((it) => [it.lat, it.lng] as [number, number])
          );

          if (activeGroupLevel === 'kabupaten') {
            if (
              cluster.label !== 'Wilayah Lainnya' &&
              onSelectKabupatenRef.current
            ) {
              skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
              onSelectKabupatenRef.current(cluster.label);
            }
            programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
            map.flyTo(groupBounds.getCenter(), KECAMATAN_ZOOM, {
              duration: 0.55,
            });
            return;
          }

          if (activeGroupLevel === 'kecamatan') {
            if (cluster.label !== 'Kec. Tidak Tercatat') {
              skipAutoFitUntilRef.current = Date.now() + SKIP_AUTOFIT_WINDOW_MS;
              onSelectKecamatanRef.current(cluster.label);
            }
            programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
            map.flyTo(groupBounds.getCenter(), DESA_ZOOM, {
              duration: 0.55,
            });
            return;
          }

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

          const boundsZoom = map.getBoundsZoom(groupBounds, false, L.point(60, 60));
          const nextZoom = Math.min(Math.max(boundsZoom, POINT_MIN_ZOOM), 17);
          programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
          map.flyTo(groupBounds.getCenter(), nextZoom, { duration: 0.55 });
        });

        clusterMarker.addTo(layer);
      });

      return;
    }

    // Mode pin individu (sebar pin jika koordinatnya identik agar tidak ketumpuk)
    const radii = getMarkerRadii();
    const ring = getSelectedRing(theme);
    const spreadCoords = getSpreadLatLng(mappableIncidents);
    mappableIncidents.forEach((item) => {
      const isSel = selectedId === item.id;
      const [pinLat, pinLng] = spreadCoords.get(item.id) || [item.lat, item.lng];
      const marker = L.circleMarker([pinLat, pinLng], {
        radius: isSel ? radii.selected : radii.base,
        fillColor: isSel ? '#dc2626' : '#ef4444',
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
  }, [mappableIncidents, activeGroupLevel, selectedId, theme]);

// 8. Pastikan pin terpilih terlihat jelas
  useEffect(() => {
    const radii = getMarkerRadii();
    const ring = getSelectedRing(themeRef.current);
    Object.entries(markersMapRef.current).forEach(([id, marker]) => {
      const isSelected = selectedIncident?.id === id;
      marker.setStyle({
        radius: isSelected ? radii.selected : radii.base,
        fillColor: isSelected ? '#dc2626' : '#ef4444',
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
    const isHiddenInsideCluster = activeGroupLevel !== 'point';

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
  }, [selectedIncident, activeGroupLevel]);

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

  // 10. Saat Reset Filter diklik -> kembalikan kamera ke awal
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !resetViewNonce) return;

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
  
  const activeRegionLabel = activeDesa
    ? `Kel/Desa ${activeDesa}`
    : activeKecamatan
      ? `Kec. ${activeKecamatan}`
      : activeKabupaten;

  const handleClearActiveRegion = () => {
    if (activeDesa && onSelectDesa) {
      onSelectDesa('');
      return;
    }
    if (activeKecamatan) {
      onSelectKecamatan('');
      return;
    }
    if (activeKabupaten && onSelectKabupaten) {
      onSelectKabupaten('');
    }
  };

  return (
    <>
      <div ref={containerRef} className="map-canvas" />

      <div className="map-top-controls">
        <div
          className="map-mode-bar"
          role="group"
          aria-label="Mode pengelompokan peta"
        >
          {MODE_OPTIONS.map((opt) => {
            const isActive = groupMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                className={`map-mode-btn ${isActive ? 'map-mode-btn--active' : ''}`}
                aria-pressed={isActive}
                onClick={() => setGroupMode(opt.id)}
                title={
                  opt.id === 'auto'
                    ? 'Otomatis mengikuti zoom & filter wilayah aktif'
                    : `Kunci tampilan ke level ${opt.label}`
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {activeRegionLabel && (
          <button
            type="button"
            className="map-region-badge"
            onClick={handleClearActiveRegion}
            title="Hapus filter wilayah ini"
          >
            <span>📍 {activeRegionLabel}</span>
            <span aria-hidden="true">✕</span>
          </button>
        )}
      </div>

      <div className="map-legend" aria-hidden="true">
        <span className="map-legend-item">
          <span className="map-heat-swatch map-heat-swatch--t0" /> Nihil
        </span>
        <span className="map-legend-item">
          <span className="map-heat-swatch map-heat-swatch--t1" /> Sedikit
        </span>
        <span className="map-legend-item">
          <span className="map-heat-swatch map-heat-swatch--t2" /> Sedang
        </span>
        <span className="map-legend-item">
          <span className="map-heat-swatch map-heat-swatch--t3" /> Banyak
        </span>
        <span className="map-legend-item">
          <span className="map-heat-swatch map-heat-swatch--t4" /> Terbanyak
        </span>
        <span className="map-legend-item">
          <span className="map-dot map-dot--red" /> Titik
        </span>
        <span className="map-legend-item">
          <span className="map-dot map-dot--selected" /> Terpilih
        </span>
      </div>
    </>
  );
}