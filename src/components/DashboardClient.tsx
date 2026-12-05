'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { DASHBOARD_CONFIG } from '@/lib/config';
import { IncidentFilterState, IncidentItem } from '@/lib/types';
import { filterIncidents } from '@/lib/incidentUtils';
import IncidentFilters from './IncidentFilters';
import IncidentList from './IncidentList';
import IncidentDetailCard from './IncidentDetailCard';

const IncidentMap = dynamic(() => import('./IncidentMap'), {
  ssr: false,
  loading: () => <div className="map-canvas" />,
});

interface DashboardClientProps {
  initialIncidents: IncidentItem[];
  fetchError: string | null;
}

export default function DashboardClient({
  initialIncidents,
  fetchError,
}: DashboardClientProps) {
  const router = useRouter();
  const mapStageRef = useRef<HTMLElement | null>(null);
  const [isPending, startTransition] = useTransition();
  const [theme, setTheme] = useState<'dark' | 'light'>(DASHBOARD_CONFIG.defaultTheme);
  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    incident: IncidentItem;
    nonce: number;
  } | null>(null);
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const [aboutOpen, setAboutOpen] = useState(false);

  const [filters, setFilters] = useState<IncidentFilterState>({
    year: '',
    month: '',
    province: '',
    kabupaten: '',
    kecamatan: '',
    desa: '',
    cause: '',
    object: '',
    lossMode: 'all',
  });

  useEffect(() => {
    const saved = localStorage.getItem('damkar-theme');
    if (saved === 'light' || saved === 'dark') {
      setTheme(saved);
      document.documentElement.setAttribute('data-theme', saved);
    } else {
      document.documentElement.setAttribute('data-theme', DASHBOARD_CONFIG.defaultTheme);
    }
  }, []);

  useEffect(() => {
    if (!aboutOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAboutOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [aboutOpen]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('damkar-theme', next);
    document.documentElement.setAttribute('data-theme', next);
  };

  const handleRefresh = () => {
    startTransition(() => {
      router.refresh();
    });
  };

  const handleMapSelectKabupaten = (kabupaten: string) => {
    setFilters((prev) => ({
      ...prev,
      province: kabupaten ? 'Jawa Barat' : prev.province,
      kabupaten,
      kecamatan: '',
      desa: '',
    }));
  };

  const handleMapSelectKecamatan = (kecamatan: string) => {
    setFilters((prev) => {
      if (!kecamatan) {
        return { ...prev, kecamatan: '', desa: '' };
      }
      const matched = filtered.find(
        (i) => i.kecamatan.toLowerCase() === kecamatan.toLowerCase()
      );
      return {
        ...prev,
        province: 'Jawa Barat',
        kabupaten: matched?.kabupaten || prev.kabupaten,
        kecamatan,
        desa: '',
      };
    });
  };

  const handleMapSelectDesa = (
    desa: string,
    kecamatan?: string,
    kabupaten?: string
  ) => {
    setFilters((prev) => {
      if (!desa) {
        return { ...prev, desa: '' };
      }
      const matched = initialIncidents.find(
        (i) => i.desa.toLowerCase() === desa.toLowerCase()
      );
      return {
        ...prev,
        province: 'Jawa Barat',
        kabupaten: matched?.kabupaten || kabupaten || prev.kabupaten,
        kecamatan: matched?.kecamatan || kecamatan || prev.kecamatan,
        desa,
      };
    });
  };

  const handleZoomOutClearFilter = useCallback(
    (level: 'desa' | 'kecamatan' | 'kabupaten') => {
      setFilters((prev) => {
        if (level === 'desa') {
          if (!prev.desa) return prev;
          return { ...prev, desa: '' };
        }
        if (level === 'kecamatan') {
          if (!prev.kecamatan && !prev.desa) return prev;
          return { ...prev, kecamatan: '', desa: '' };
        }
        if (!prev.kabupaten && !prev.kecamatan && !prev.desa) return prev;
        return {
          ...prev,
          province: '',
          kabupaten: '',
          kecamatan: '',
          desa: '',
        };
      });
    },
    []
  );

  const handleZoomToIncident = useCallback((item: IncidentItem) => {
    setSelectedIncident(item);
    setFocusRequest((prev) => ({
      incident: item,
      nonce: (prev?.nonce || 0) + 1,
    }));

    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      mapStageRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  }, []);

  const filtered = useMemo(
    () => filterIncidents(initialIncidents, filters),
    [initialIncidents, filters]
  );

  const statsHeader = useMemo(() => {
    const inArea = initialIncidents.filter((i) => i.isInServiceArea).length;
    const outArea = initialIncidents.filter(
      (i) => i.lat !== null && i.lng !== null && !i.isInServiceArea
    ).length;
    const latestSync = initialIncidents.find((i) => i.lastSync)?.lastSync || '';
    return { inArea, outArea, latestSync };
  }, [initialIncidents]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <div className="topbar-logo" aria-hidden="true">
            🔥
          </div>
          <div>
            <h1 className="topbar-title">{DASHBOARD_CONFIG.title}</h1>
            <p className="topbar-subtitle">
              {statsHeader.inArea} dari {initialIncidents.length} kejadian terpetakan
              {statsHeader.outArea > 0
                ? ` • ${statsHeader.outArea} titik di luar area layanan`
                : ''}
              {statsHeader.latestSync ? ` • Data per ${statsHeader.latestSync} WIB` : ''}
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="topbar-btn topbar-btn--icon"
            onClick={() => setAboutOpen(true)}
            aria-label="Tentang Situs dan Teknologi yang Digunakan"
            title="Tentang Situs & Teknologi"
          >
            !
          </button>

          <button
            type="button"
            className="topbar-btn"
            onClick={toggleTheme}
            aria-label="Ganti Mode Tema"
          >
            {theme === 'light' ? '🌙 Dark' : '☀️ Light'}
          </button>

          <button
            type="button"
            className="topbar-btn"
            disabled={isPending}
            onClick={handleRefresh}
          >
            {isPending ? 'Memuat...' : '↻ Refresh Data'}
          </button>
        </div>
      </header>

      {fetchError && (
        <div className="error-banner" role="alert">
          <strong>Gagal Memuat Data:</strong> {fetchError}
        </div>
      )}

      <div className="workspace">
        <aside className="sidebar-panel">
          <IncidentFilters
            allIncidents={initialIncidents}
            filteredIncidents={filtered}
            filters={filters}
            onChange={(next) => {
              const isResetAll =
                !next.year &&
                !next.month &&
                !next.province &&
                !next.kabupaten &&
                !next.kecamatan &&
                !next.desa &&
                !next.cause &&
                !next.object &&
                next.lossMode === 'all';

              setFilters(next);
              setSelectedIncident(null);

              if (isResetAll) {
                setResetViewNonce((n) => n + 1);
              }
            }}
            onZoomToIncident={handleZoomToIncident}
          />

          <IncidentList
            incidents={filtered}
            selectedId={selectedIncident?.id || null}
            onSelect={handleZoomToIncident}
          />
        </aside>

        <main ref={mapStageRef} className="map-stage">
          <div className="map-wrapper">
            <IncidentMap
              incidents={filtered}
              selectedIncident={selectedIncident}
              focusRequest={focusRequest}
              resetViewNonce={resetViewNonce}
              activeKecamatan={filters.kecamatan}
              activeDesa={filters.desa}
              theme={theme}
              onSelectIncident={(item) => setSelectedIncident(item)}
              onSelectKecamatan={handleMapSelectKecamatan}
              onSelectKabupaten={handleMapSelectKabupaten}
              onSelectDesa={handleMapSelectDesa}
              onZoomOutClearFilter={handleZoomOutClearFilter}
            />
          </div>

          <IncidentDetailCard
            incident={selectedIncident}
            onClose={() => setSelectedIncident(null)}
          />
        </main>
      </div>

      {/* Modal Info Sistem ("!") */}
      {aboutOpen && (
        <div
          className="kpi-modal-backdrop"
          onClick={() => setAboutOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Tentang Situs"
        >
          <div className="kpi-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="kpi-modal-header">
              <h3 className="kpi-modal-title">Tentang Situs & Arsitektur Sistem</h3>
              <button
                type="button"
                className="detail-close-btn"
                onClick={() => setAboutOpen(false)}
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            <div className="kpi-modal-body">
              <div className="about-item">
                <strong>Kerangka Aplikasi Web</strong>
                <p>
                  Next.js (App Router) & TypeScript untuk pemrosesan data sisi server dan
                  antarmuka responsif mode terang/gelap.
                </p>
              </div>

              <div className="about-item">
                <strong>Peta & Batas Administratif</strong>
                <p>
                  Leaflet.js dengan peta dasar OpenStreetMap (OSM) dan poligon batas
                  administratif Kota Cirebon beserta 5 kecamatan dari Overpass / Nominatim
                  OSM.
                </p>
              </div>

              <div className="about-item">
                <strong>Alur Data & Otomasi Backend</strong>
                <p>
                  Google Forms → Google Sheets → Google Apps Script untuk ekstraksi koordinat
                  tautan peta, validasi radius wilayah 45 km, serta penyaringan otomatis
                  kolom pribadi (PII) sebelum dipublikasikan.
                </p>
              </div>

              <div className="about-item">
                <strong>Klasifikasi & Normalisasi AI</strong>
                <p>
                  Google Gemini API (<code>gemini-3.5-flash-lite</code>) digunakan untuk
                  menyeragamkan pembagian kelurahan/kecamatan/kabupaten, kategori dugaan
                  penyebab, objek terbakar, dan konversi taksiran kerugian Rupiah.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}