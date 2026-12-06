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

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const INITIAL_CITY_ZOOM = 12; // Skala 3 km = tingkat Kota/Kab
const KECAMATAN_ZOOM = 13;    // Skala 1 km = tingkat Kecamatan
const DESA_ZOOM = 14;         // Skala 500 m = tingkat Kel/Desa
const POINT_MIN_ZOOM = 15;    // Zoom >= 15 pecah jadi pin individual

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

function getGroupLevelByZoom(zoom: number): AdminGroupLevel {
  if (zoom <= 12) return 'kabupaten';
  if (zoom === 13) return 'kecamatan';
  if (zoom === 14) return 'desa';
  return 'point';
}

function getGroupLevelLabel(level: AdminGroupLevel): string {
  if (level === 'kabupaten') return 'Kota/Kab';
  if (level === 'kecamatan') return 'Kecamatan';
  if (level === 'desa') return 'Kel/Desa';
  return 'Titik';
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
  themeRef.current = theme;

  const [boundaryData, setBoundaryData] =
    useState<AdminBoundaryCollection | null>(null);
  const [clusterEnabled, setClusterEnabled] = useState(true);
  const [currentZoom, setCurrentZoom] = useState(INITIAL_CITY_ZOOM);

  const onSelectIncidentRef = useRef(onSelectIncident);
  onSelectIncidentRef.current = onSelectIncident;

  const onSelectKecamatanRef = useRef(onSelectKecamatan);
  onSelectKecamatanRef.current = onSelectKecamatan;

  const onSelectKabupatenRef = useRef(onSelectKabupaten);
  onSelectKabupatenRef.current = onSelectKabupaten;

  const onSelectDesaRef = useRef(onSelectDesa);
  onSelectDesaRef.current = onSelectDesa;

  const onZoomOutClearFilterRef = useRef(onZoomOutClearFilter);
  onZoomOutClearFilterRef.current = onZoomOutClearFilter;

  const activeKabRef = useRef(activeKabupaten);
  activeKabRef.current = activeKabupaten;

  const activeKecRef = useRef(activeKecamatan);
  activeKecRef.current = activeKecamatan;

  const activeDesaRef = useRef(activeDesa);
  activeDesaRef.current = activeDesa;

  const selectedId = selectedIncident?.id || null;
  const showDesaBoundaries = currentZoom >= DESA_ZOOM; // Muncul hanya saat skala <= 500m (zoom >= 14)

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

  const activeGroupLevel: AdminGroupLevel = clusterEnabled
    ? getGroupLevelByZoom(currentZoom)
    : 'point';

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
      className: theme === 'dark' ? 'map-tiles-dark' : '',
    }).addTo(map);

    L.control.scale({ imperial: false }).addTo(map);

    boundaryLayerRef.current = L.layerGroup().addTo(map);
    desaLayerGroupRef.current = L.layerGroup(); // Belum ditambahkan sampai zoom >= 14 (500 m)
    markersLayerRef.current = L.layerGroup().addTo(map);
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
            const kec = feature?.properties?.kecamatan || '';
            const isSelected =
              activeKecRef.current.toLowerCase() === kec.toLowerCase();
            return {
              color: theme === 'dark' ? '#38bdf8' : '#0284c7',
              weight: isSelected ? 2.5 : 1.5,
              dashArray: '5, 5',
              fillColor: isSelected ? '#0284c7' : '#38bdf8',
              fillOpacity: isSelected ? 0.14 : 0.03,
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
                target.setStyle({ fillOpacity: 0.16, weight: 2.5 });
              },
              mouseout: (e) => {
                const target = e.target as L.Path;
                const isSel =
                  activeKecRef.current.toLowerCase() === kec.toLowerCase();
                target.setStyle({
                  fillOpacity: isSel ? 0.14 : 0.03,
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
            const isSelected =
              activeDesaRef.current.toLowerCase() === desaName.toLowerCase();
            return {
              color: theme === 'dark' ? '#34d399' : '#059669',
              weight: isSelected ? 2.5 : 1.4,
              dashArray: '3, 4',
              fillColor: isSelected ? '#059669' : '#34d399',
              fillOpacity: isSelected ? 0.18 : 0.04,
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
                target.setStyle({ fillOpacity: 0.2, weight: 2.4 });
              },
              mouseout: (e) => {
                const target = e.target as L.Path;
                const isSel =
                  activeDesaRef.current.toLowerCase() === desaName.toLowerCase();
                target.setStyle({
                  fillOpacity: isSel ? 0.18 : 0.04,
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
            color: theme === 'dark' ? '#f87171' : '#dc2626',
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
    if (kecGeoJsonRef.current) {
      kecGeoJsonRef.current.setStyle((feature) => {
        const kec = feature?.properties?.kecamatan || '';
        const isSelected =
          activeKecamatan.toLowerCase() === kec.toLowerCase();
        return {
          color: theme === 'dark' ? '#38bdf8' : '#0284c7',
          weight: isSelected ? 2.5 : 1.5,
          dashArray: '5, 5',
          fillColor: isSelected ? '#0284c7' : '#38bdf8',
          fillOpacity: isSelected ? 0.14 : 0.03,
        };
      });

      kecGeoJsonRef.current.eachLayer((subLayer) => {
        const feat = (subLayer as L.Layer & { feature?: GeoJSON.Feature })
          .feature;
        const kec = String(feat?.properties?.kecamatan || '');
        if (!kec) return;
        const count = kecCounts[kec.toLowerCase()] || 0;
        subLayer.setTooltipContent(
          `<strong>Kec. ${escapeHtml(kec)}</strong><br/>${count} kejadian (klik untuk filter)`
        );
      });
    }

    if (desaGeoJsonRef.current) {
      desaGeoJsonRef.current.setStyle((feature) => {
        const desaName = feature?.properties?.name || '';
        const isSelected =
          activeDesa.toLowerCase() === desaName.toLowerCase();
        return {
          color: theme === 'dark' ? '#34d399' : '#059669',
          weight: isSelected ? 2.5 : 1.4,
          dashArray: '3, 4',
          fillColor: isSelected ? '#059669' : '#34d399',
          fillOpacity: isSelected ? 0.18 : 0.04,
        };
      });

      desaGeoJsonRef.current.eachLayer((subLayer) => {
        const feat = (subLayer as L.Layer & { feature?: GeoJSON.Feature })
          .feature;
        const desaName = String(feat?.properties?.name || '');
        const kecName = String(feat?.properties?.kecamatan || '');
        if (!desaName) return;
        const count = desaCounts[desaName.toLowerCase()] || 0;
        const subKec = kecName ? ` • Kec. ${escapeHtml(kecName)}` : '';
        subLayer.setTooltipContent(
          `<strong>Kel/Desa ${escapeHtml(desaName)}</strong>${subKec}<br/>${count} kejadian (klik untuk filter)`
        );
      });
    }

    if (cityGeoJsonRef.current) {
      cityGeoJsonRef.current.setStyle({
        color: theme === 'dark' ? '#f87171' : '#dc2626',
        weight: 2.5,
        dashArray: '9, 6',
        fill: false,
      });
    }
  }, [theme, activeKecamatan, activeDesa, kecCounts, desaCounts]);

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
        activeGroupLevel
      );

      clusters.forEach((cluster) => {
        const count = cluster.items.length;
        const containsSelected = cluster.items.some(
          (it) => it.id === selectedId
        );

        const icon = L.divIcon({
          html: `
            <div class="region-cluster-pill ${
              containsSelected ? 'region-cluster-pill--selected' : ''
            }">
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

          const groupBounds = L.latLngBounds(
            cluster.items.map((it) => [it.lat, it.lng] as [number, number])
          );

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
            map.flyTo(groupBounds.getCenter(), KECAMATAN_ZOOM, {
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
            programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
            map.flyTo(groupBounds.getCenter(), DESA_ZOOM, {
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

          const boundsZoom = map.getBoundsZoom(groupBounds, false, L.point(60, 60));
          const nextZoom = Math.min(Math.max(boundsZoom, POINT_MIN_ZOOM), 17);
          programmaticUntilRef.current = Date.now() + PROGRAMMATIC_WINDOW_MS;
          map.flyTo(groupBounds.getCenter(), nextZoom, { duration: 0.55 });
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

  // 8. Pastikan pin terpilih terlihat jelas (tidak ketutup drawer kanan / bottom sheet)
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

  return (
    <>
      <div ref={containerRef} className="map-canvas" />

      <div className="map-top-controls">
        <button
          type="button"
          className={`map-chip-btn ${clusterEnabled ? 'map-chip-btn--active' : ''}`}
          onClick={() => setClusterEnabled((prev) => !prev)}
          title="Otomatis kelompokkan per Kota/Kab (zoom jauh), Kecamatan (sedang), Kel/Desa (dekat), dan Titik (paling dekat)"
        >
          {clusterEnabled
            ? `◉ Kelompok Wilayah: ON (${getGroupLevelLabel(activeGroupLevel)})`
            : '○ Kelompok Wilayah: OFF'}
        </button>
      </div>

      <div className="map-legend" aria-hidden="true">
        <span className="map-legend-item">
          <span className="map-dot map-dot--red" /> Titik Kejadian
        </span>
        <span className="map-legend-item">
          <span className="map-dot map-dot--selected" /> Terpilih
        </span>
        <span className="map-legend-item">
          <span className="map-dash-line map-dash-line--city" /> Batas Kota
        </span>
        <span className="map-legend-item">
          <span className="map-dash-line map-dash-line--kec" /> Batas Kec.
        </span>
        {showDesaBoundaries && (
          <span className="map-legend-item">
            <span
              className="map-dash-line"
              style={{ borderBottom: '2px dashed #10b981' }}
            />{' '}
            Batas Kel/Desa
          </span>
        )}
      </div>
    </>
  );
}