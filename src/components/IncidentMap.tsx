'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { DASHBOARD_CONFIG } from '@/lib/config';
import { IncidentItem } from '@/lib/types';

interface IncidentMapProps {
  incidents: IncidentItem[];
  selectedIncident: IncidentItem | null;
  theme: 'dark' | 'light';
  onSelectIncident: (item: IncidentItem) => void;
}

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

export default function IncidentMap({
  incidents,
  selectedIncident,
  theme,
  onSelectIncident,
}: IncidentMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersMapRef = useRef<Record<string, L.CircleMarker>>({});

  const mappableIncidents = useMemo(
    () =>
      incidents.filter(
        (i): i is IncidentItem & { lat: number; lng: number } =>
          i.isInServiceArea && i.lat !== null && i.lng !== null
      ),
    [incidents]
  );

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

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      markersMapRef.current = {};
    };
  }, []);

  useEffect(() => {
    const container = tileLayerRef.current?.getContainer();
    if (!container) return;
    if (theme === 'dark') {
      container.classList.add('map-tiles-dark');
    } else {
      container.classList.remove('map-tiles-dark');
    }
  }, [theme]);

  // Render marker hanya saat daftar kejadian terfilter berubah
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markersMapRef.current = {};

    const bounds: [number, number][] = [];

    mappableIncidents.forEach((item) => {
      bounds.push([item.lat, item.lng]);

      const marker = L.circleMarker([item.lat, item.lng], {
        radius: 7,
        fillColor: '#ef4444',
        color: '#ffffff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      });

      marker.bindTooltip(`${item.objek} — ${item.tanggalFormatted}`, {
        direction: 'top',
        offset: [0, -6],
      });

      marker.on('click', () => onSelectIncident(item));
      marker.addTo(layer);
      markersMapRef.current[item.id] = marker;
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [mappableIncidents, onSelectIncident]);

  // Highlight marker & flyTo saat dipilih (menutup detail TIDAK me-reset zoom)
  useEffect(() => {
    Object.entries(markersMapRef.current).forEach(([id, marker]) => {
      const isSelected = selectedIncident?.id === id;
      marker.setStyle({
        radius: isSelected ? 11 : 7,
        fillColor: isSelected ? '#f59e0b' : '#ef4444',
        weight: isSelected ? 3 : 2,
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

    map.flyTo([selectedIncident.lat, selectedIncident.lng], 15, { duration: 0.6 });
  }, [selectedIncident]);

  return (
    <>
      <div ref={containerRef} className="map-canvas" />
      <div className="map-legend" aria-hidden="true">
        <span className="map-legend-item">
          <span className="map-dot map-dot--red" /> Titik Kejadian
        </span>
        <span className="map-legend-item">
          <span className="map-dot map-dot--amber" /> Terpilih
        </span>
      </div>
    </>
  );
}