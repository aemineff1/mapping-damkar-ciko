'use client';

import React, { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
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

type MobileTab = 'peta' | 'statistik' | 'daftar';

const KECAMATAN_KOTA_CIREBON = [
  'Harjamukti',
  'Kejaksan',
  'Kesambi',
  'Lemahwungkuk',
  'Pekalipan',
];

const EMPTY_FILTERS: IncidentFilterState = {
  year: '',
  month: '',
  province: '',
  kabupaten: '',
  kecamatan: '',
  desa: '',
  cause: '',
  object: '',
  lossMode: 'all',
};

const iconProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

function IconMap() {
  return (
    <svg {...iconProps}>
      <path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

function IconStats() {
  return (
    <svg {...iconProps}>
      <line x1="5" y1="20" x2="5" y2="11" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="19" y1="20" x2="19" y2="14" />
    </svg>
  );
}

function IconList() {
  return (
    <svg {...iconProps}>
      <line x1="9" y1="6" x2="20" y2="6" />
      <line x1="9" y1="12" x2="20" y2="12" />
      <line x1="9" y1="18" x2="20" y2="18" />
      <circle cx="4.5" cy="6" r="1" />
      <circle cx="4.5" cy="12" r="1" />
      <circle cx="4.5" cy="18" r="1" />
    </svg>
  );
}

export default function DashboardClient({
  initialIncidents,
  fetchError,
}: DashboardClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [theme, setTheme] = useState<'dark' | 'light'>(DASHBOARD_CONFIG.defaultTheme);
  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    incident: IncidentItem;
    nonce: number;
  } | null>(null);
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('peta');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const [filters, setFilters] = useState<IncidentFilterState>(EMPTY_FILTERS);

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

  useEffect(() => {
    if (!filterSheetOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFilterSheetOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024) setFilterSheetOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, [filterSheetOpen]);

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
      const matched = initialIncidents.find(
        (i) => i.kecamatan.toLowerCase() === kecamatan.toLowerCase()
      );
      const isKotaKec = KECAMATAN_KOTA_CIREBON.some(
        (k) => k.toLowerCase() === kecamatan.toLowerCase()
      );
      const resolvedKab =
        matched?.kabupaten || (isKotaKec ? 'Kota Cirebon' : 'Kab. Cirebon');

      return {
        ...prev,
        province: 'Jawa Barat',
        kabupaten: resolvedKab,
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
      setMobileTab('peta');
    }
  }, []);

  const filtered = useMemo(
    () => filterIncidents(initialIncidents, filters),
    [initialIncidents, filters]
  );

  const mobileSummary = useMemo(() => {
    const kecMap = new Map<string, number>();
    const causeMap = new Map<string, number>();

    filtered.forEach((item) => {
      const kec = (item.kecamatan || '').trim();
      if (kec) kecMap.set(kec, (kecMap.get(kec) || 0) + 1);

      const cause = (item.penyebabRapih || '').trim();
      if (cause) causeMap.set(cause, (causeMap.get(cause) || 0) + 1);
    });

    const topKec = Array.from(kecMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    const topCauses = Array.from(causeMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    return {
      topKec,
      maxKec: topKec[0]?.[1] || 1,
      topCauses,
      maxCause: topCauses[0]?.[1] || 1,
    };
  }, [filtered]);

  const statsHeader = useMemo(() => {
    const inArea = initialIncidents.filter((i) => i.isInServiceArea).length;
    const outArea = initialIncidents.filter(
      (i) => i.lat !== null && i.lng !== null && !i.isInServiceArea
    ).length;
    const latestSync = initialIncidents.find((i) => i.lastSync)?.lastSync || '';
    return { inArea, outArea, latestSync };
  }, [initialIncidents]);

  const metaText = [
    `${statsHeader.inArea} dari ${initialIncidents.length} kejadian terpetakan`,
    statsHeader.outArea > 0 ? `${statsHeader.outArea} titik di luar area layanan` : '',
    statsHeader.latestSync ? `Data per ${statsHeader.latestSync} WIB` : '',
  ]
    .filter(Boolean)
    .join(' • ');

  const activeFilterCount = [
    filters.year,
    filters.month,
    filters.province || filters.kabupaten || filters.kecamatan || filters.desa,
    filters.cause,
    filters.object,
    filters.lossMode !== 'all' ? 'aktif' : '',
  ].filter(Boolean).length;

  const applyFilters = (next: IncidentFilterState) => {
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
  };

  const tabs: { id: MobileTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'peta', label: 'Peta', icon: <IconMap /> },
    { id: 'statistik', label: 'Statistik', icon: <IconStats /> },
    { id: 'daftar', label: 'Daftar', icon: <IconList />, count: filtered.length },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-brand">
          <div className="topbar-logo" aria-hidden="true">
            🔥
          </div>
          <div>
            <h1 className="topbar-title">
              <span className="topbar-title-full">{DASHBOARD_CONFIG.title}</span>
              <span className="topbar-title-short">{DASHBOARD_CONFIG.shortTitle}</span>
            </h1>
            <p className="topbar-subtitle">{metaText}</p>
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
            <span aria-hidden="true">i</span>
          </button>

          <button
            type="button"
            className="topbar-btn"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'}
          >
            <span aria-hidden="true">{theme === 'light' ? '🌙' : '☀️'}</span>
            <span className="btn-label"> {theme === 'light' ? 'Gelap' : 'Terang'}</span>
          </button>

          <button
            type="button"
            className="topbar-btn"
            disabled={isPending}
            onClick={handleRefresh}
            aria-label="Muat ulang data"
          >
            <span aria-hidden="true">↻</span>
            <span className="btn-label"> {isPending ? 'Memuat...' : 'Muat Ulang'}</span>
          </button>
        </div>
      </header>

      {fetchError && (
        <div className="error-banner" role="alert">
          <strong>Gagal Memuat Data:</strong> {fetchError}
        </div>
      )}

      <div className="mobile-toolbar">
        <button
          type="button"
          className="toolbar-filter-btn"
          aria-haspopup="dialog"
          onClick={() => setFilterSheetOpen(true)}
        >
          <span>Filter</span>
          {activeFilterCount > 0 && (
            <span className="toolbar-badge" aria-label={`${activeFilterCount} filter aktif`}>
              {activeFilterCount}
            </span>
          )}
        </button>
        {activeFilterCount > 0 && (
          <button type="button" className="toolbar-reset" onClick={() => applyFilters(EMPTY_FILTERS)}>
            ↻ Reset
          </button>
        )}
        <span className="toolbar-count">{filtered.length} kejadian</span>
      </div>

      <div className="workspace" data-tab={mobileTab}>
        <aside className="sidebar-panel">
          <div className="sidebar-sticky-top">
            <p className="sidebar-meta">{metaText}</p>
            <IncidentFilters
              allIncidents={initialIncidents}
              filteredIncidents={filtered}
              filters={filters}
              onChange={applyFilters}
              sheetOpen={filterSheetOpen}
              onSheetOpenChange={setFilterSheetOpen}
              onZoomToIncident={handleZoomToIncident}
            />

            {/* Ringkasan mini khusus tab Statistik mobile/tablet (< 1024px) */}
            {(mobileSummary.topKec.length > 0 || mobileSummary.topCauses.length > 0) && (
              <div className="mobile-stats-summary">
                {mobileSummary.topKec.length > 0 && (
                  <section className="mobile-summary-card" aria-label="Top 3 Kecamatan">
                    <h3 className="mobile-summary-title">Top 3 Kecamatan</h3>
                    <div className="mobile-summary-list">
                      {mobileSummary.topKec.map(([name, count]) => (
                        <div key={name} className="mobile-summary-row">
                          <div className="mobile-summary-meta">
                            <span className="mobile-summary-name">{name}</span>
                            <span className="mobile-summary-val">{count} kejadian</span>
                          </div>
                          <div className="mobile-summary-track">
                            <div
                              className="mobile-summary-fill"
                              style={{
                                width: `${Math.round((count / mobileSummary.maxKec) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {mobileSummary.topCauses.length > 0 && (
                  <section className="mobile-summary-card" aria-label="Penyebab Dominan">
                    <h3 className="mobile-summary-title">Penyebab Dominan</h3>
                    <div className="mobile-summary-list">
                      {mobileSummary.topCauses.map(([name, count]) => (
                        <div key={name} className="mobile-summary-row">
                          <div className="mobile-summary-meta">
                            <span className="mobile-summary-name">{name}</span>
                            <span className="mobile-summary-val">{count} kejadian</span>
                          </div>
                          <div className="mobile-summary-track">
                            <div
                              className="mobile-summary-fill mobile-summary-fill--amber"
                              style={{
                                width: `${Math.round((count / mobileSummary.maxCause) * 100)}%`,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>

          <div className="sidebar-list-scroll">
            <IncidentList
              incidents={filtered}
              selectedId={selectedIncident?.id || null}
              onSelect={handleZoomToIncident}
            />
          </div>
        </aside>

        <main className="map-stage">
          <div className="map-wrapper">
            <IncidentMap
              incidents={filtered}
              selectedIncident={selectedIncident}
              focusRequest={focusRequest}
              resetViewNonce={resetViewNonce}
              activeKabupaten={filters.kabupaten}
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

      <nav className="mobile-tabbar" aria-label="Pilih tampilan">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className="mobile-tab"
            aria-current={mobileTab === tab.id ? 'page' : undefined}
            onClick={() => setMobileTab(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count !== undefined && <span className="mobile-tab-count">{tab.count}</span>}
          </button>
        ))}
      </nav>

      {/* Modal Info Sistem ("i") */}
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