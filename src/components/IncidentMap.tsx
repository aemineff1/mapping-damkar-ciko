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
  activeKecamatan: string;
  theme: 'dark' | 'light';
  onSelectIncident: (item: IncidentItem) => void;
  onSelectKecamatan: (kecamatan: string) => void;
}

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const CLUSTER_MAX_ZOOM = 13; // Zoom <= 13 titik dikelompokkan; Zoom >= 14 pecah jadi pin individu

type MappableIncident = IncidentItem & { lat: number; lng: number };

interface PointCluster {
  id: string;
  lat: number;
  lng: number;
  items: MappableIncident[];
}

function buildScreenClusters(
  map: L.Map,
  items: MappableIncident[],
  radiusPx: number
): PointCluster[] {
  const projected = items.map((item) => ({
    item,
    pt: map.latLngToLayerPoint([item.lat, item.lng]),
  }));

  const visited = new Array<boolean>(projected.length).fill(false);
  const clusters: PointCluster[] = [];

  for (let i = 0; i < projected.length; i++) {
    if (visited[i]) continue;
    visited[i] = true;

    const group = [projected[i].item];
    let sumLat = projected[i].item.lat;
    let sumLng = projected[i].item.lng;

    for (let j = i + 1; j < projected.length; j++) {
      if (visited[j]) continue;
      const dx = projected[i].pt.x - projected[j].pt.x;
      const dy = projected[i].pt.y - projected[j].pt.y;
      if (Math.hypot(dx, dy) <= radiusPx) {
        visited[j] = true;
        group.push(projected[j].item);
        sumLat += projected[j].item.lat;
        sumLng += projected[j].item.lng;
      }
    }

    clusters.push({
      id: group.length === 1 ? group[0].id : `cluster-${i}-${group.length}`,
      lat: sumLat / group.length,
      lng: sumLng / group.length,
      items: group,
    });
  }

  return clusters;
}

/**
 * Hitung titik tengah kamera agar pin tidak ketutup drawer kanan (desktop)
 * atau bottom sheet (mobile).
 */
function getDrawerSafeCenter(
  map: L.Map,
  targetLatLng: L.LatLng,
  zoom: number
): L.LatLng {
  const size = map.getSize();
  const isMobile = size.x < 768;
  const offset: [number, number] = isMobile ? [0, 110] : [165, 0];
  const projected = map.project(targetLatLng, zoom);
  return map.unproject(projected.add(offset), zoom);
}

export default function IncidentMap({
  incidents,
  selectedIncident,
  focusRequest,
  activeKecamatan,
  theme,
  onSelectIncident,
  onSelectKecamatan,
}: IncidentMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const boundaryLayerRef = useRef<L.LayerGroup | null>(null);
  const kecGeoJsonRef = useRef<L.GeoJSON | null>(null);
  const cityGeoJsonRef = useRef<L.GeoJSON | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersMapRef = useRef<Record<string, L.CircleMarker>>({});
  const lastDatasetSigRef = useRef<string>('');

  const [boundaryData, setBoundaryData] =
    useState<AdminBoundaryCollection | null>(null);
  const [clusterEnabled, setClusterEnabled] = useState(true);
  const [renderTick, setRenderTick] = useState(0);

  const onSelectIncidentRef = useRef(onSelectIncident);
  onSelectIncidentRef.current = onSelectIncident;

  const onSelectKecamatanRef = useRef(onSelectKecamatan);
  onSelectKecamatanRef.current = onSelectKecamatan;

  const activeKecRef = useRef(activeKecamatan);
  activeKecRef.current = activeKecamatan;

  const selectedId = selectedIncident?.id || null;
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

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

  // 1. Inisialisasi peta & ResizeObserver sekali saja
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [
        DASHBOARD_CONFIG.serviceArea.centerLat,
        DASHBOARD_CONFIG.serviceArea.centerLng,
      ],
      zoom: 12,
    });

    tileLayerRef.current = L.tileLayer(OSM_TILE_URL, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: theme === 'dark' ? 'map-tiles-dark' : '',
    }).addTo(map);

    L.control.scale({ imperial: false }).addTo(map);

    boundaryLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const handleZoomEnd = () => setRenderTick((t) => t + 1);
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
      kecGeoJsonRef.current = null;
      cityGeoJsonRef.current = null;
      markersLayerRef.current = null;
      markersMapRef.current = {};
    };
  }, []);

  // 2. Update filter CSS dark/light tile tanpa menyentuh posisi kamera
  useEffect(() => {
    const container = tileLayerRef.current?.getContainer();
    if (!container) return;
    if (theme === 'dark') {
      container.classList.add('map-tiles-dark');
    } else {
      container.classList.remove('map-tiles-dark');
    }
  }, [theme]);

  // 3. Bangun layer GeoJSON batas administratif sekali saat data siap
  useEffect(() => {
    const layerGroup = boundaryLayerRef.current;
    if (!layerGroup || !boundaryData) return;

    layerGroup.clearLayers();
    kecGeoJsonRef.current = null;
    cityGeoJsonRef.current = null;

    const kecFeatures = boundaryData.features.filter(
      (f) => f.properties.level === 'kecamatan'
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
            polyLayer.bindTooltip(`<strong>Kec. ${kec}</strong>`, {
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

  // 4. Update style & angka tooltip kecamatan secara ringan tanpa recreate layer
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
          `<strong>Kec. ${kec}</strong><br/>${count} kejadian (klik untuk filter)`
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
  }, [theme, activeKecamatan, kecCounts]);

  // 5. Fit bounds HANYA ketika hasil filter dataset berubah
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const sig = mappableIncidents.map((i) => i.id).join('|');
    if (sig === lastDatasetSigRef.current) return;
    lastDatasetSigRef.current = sig;

    if (mappableIncidents.length > 0) {
      const bounds: [number, number][] = mappableIncidents.map((i) => [
        i.lat,
        i.lng,
      ]);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [mappableIncidents]);

  // 6. Render marker atau cluster sesuai level zoom & status terpilih
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersMapRef.current = {};

    const currentZoom = map.getZoom();
    const shouldCluster =
      clusterEnabled &&
      currentZoom <= CLUSTER_MAX_ZOOM &&
      mappableIncidents.length > 15;

    if (shouldCluster) {
      const clusters = buildScreenClusters(map, mappableIncidents, 44);

      clusters.forEach((cluster) => {
        if (cluster.items.length === 1) {
          const item = cluster.items[0];
          const isSel = selectedId === item.id;
          const marker = L.circleMarker([item.lat, item.lng], {
            radius: isSel ? 10 : 7,
            fillColor: isSel ? '#dc2626' : '#ef4444',
            color: isSel ? '#000000' : '#ffffff',
            weight: isSel ? 3 : 2,
            opacity: 1,
            fillOpacity: isSel ? 1 : 0.92,
          });

          marker.bindTooltip(`${item.objek} • ${item.tanggalFormatted}`, {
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
        } else {
          const count = cluster.items.length;
          const size = count >= 30 ? 42 : count >= 10 ? 36 : 30;
          const containsSelected = cluster.items.some(
            (it) => it.id === selectedId
          );

          const icon = L.divIcon({
            html: `<div class="map-cluster-bubble ${
              containsSelected ? 'map-cluster-bubble--selected' : ''
            }" style="width:${size}px;height:${size}px;">${count}</div>`,
            className: 'map-cluster-wrapper',
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
          });

          const clusterMarker = L.marker([cluster.lat, cluster.lng], { icon });
          clusterMarker.bindTooltip(
            `${count} kejadian di area ini (klik untuk perbesar)`,
            { direction: 'top', offset: [0, -size / 2] }
          );

          clusterMarker.on('click', (e) => {
            L.DomEvent.stopPropagation(e);
            clusterMarker.closeTooltip();
            const groupBounds = L.latLngBounds(
              cluster.items.map((it) => [it.lat, it.lng] as [number, number])
            );
            map.fitBounds(groupBounds, {
              padding: [50, 50],
              maxZoom: Math.max(currentZoom + 2, 15),
            });
          });

          clusterMarker.addTo(layer);
        }
      });

      return;
    }

    // Mode pin individu
    mappableIncidents.forEach((item) => {
      const isSel = selectedId === item.id;
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: isSel ? 10 : 7,
        fillColor: isSel ? '#dc2626' : '#ef4444',
        color: isSel ? '#000000' : '#ffffff',
        weight: isSel ? 3 : 2,
        opacity: 1,
        fillOpacity: isSel ? 1 : 0.92,
      });

      marker.bindTooltip(`${item.objek} • ${item.tanggalFormatted}`, {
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
  }, [mappableIncidents, clusterEnabled, renderTick, selectedId]);

  // 7. Pastikan pin terpilih terlihat jelas (pecah cluster jika perlu & hindari drawer)
  useEffect(() => {
    Object.entries(markersMapRef.current).forEach(([id, marker]) => {
      const isSelected = selectedIncident?.id === id;
      marker.setStyle({
        radius: isSelected ? 10 : 7,
        fillColor: isSelected ? '#dc2626' : '#ef4444',
        color: isSelected ? '#000000' : '#ffffff',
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
      clusterEnabled &&
      !markersMapRef.current[selectedIncident.id] &&
      map.getZoom() <= CLUSTER_MAX_ZOOM;

    const point = map.latLngToContainerPoint(targetLatLng);
    const size = map.getSize();
    const isMobile = size.x < 768;
    const isCoveredByDrawer = isMobile
      ? point.y > size.y - 240
      : point.x > size.x - 380;
    const isOutOfView = !map.getBounds().contains(targetLatLng);

    if (isHiddenInsideCluster || isOutOfView) {
      const targetZoom = Math.max(map.getZoom(), 15);
      const safeCenter = getDrawerSafeCenter(map, targetLatLng, targetZoom);
      map.flyTo(safeCenter, targetZoom, { duration: 0.55 });
    } else if (isCoveredByDrawer) {
      map.panBy(isMobile ? [0, 140] : [190, 0], {
        animate: true,
        duration: 0.35,
      });
    }
  }, [selectedIncident, clusterEnabled]);

  // 8. Zoom-in tajam level 16 saat klik kartu spesifik (List / Tercepat / Terlama)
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
    map.flyTo(safeCenter, targetZoom, { duration: 0.65 });
  }, [focusRequest]);

  return (
    <>
      <div ref={containerRef} className="map-canvas" />

      <div className="map-top-controls">
        <button
          type="button"
          className={`map-chip-btn ${clusterEnabled ? 'map-chip-btn--active' : ''}`}
          onClick={() => setClusterEnabled((prev) => !prev)}
          title="Sederhanakan titik yang berdekatan saat zoom out"
        >
          {clusterEnabled ? '◉ Kelompokkan Titik: ON' : '○ Kelompokkan Titik: OFF'}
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
      </div>
    </>
  );
}