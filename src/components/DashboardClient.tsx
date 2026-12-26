'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { DASHBOARD_CONFIG } from '@/lib/config';
import { IncidentFilterState, IncidentItem } from '@/lib/types';
import { filterIncidents } from '@/lib/incidentUtils';
import IncidentFilters from './IncidentFilters';
import IncidentList from './IncidentList';
import IncidentDetailCard from './IncidentDetailCard';
import StatsSummary from './StatsSummary';
import { causeFootnote, splitCauses } from '@/lib/incidentStats';
import { useDialogA11y } from '@/lib/useDialogA11y';
import { useIncidentRankings } from '@/lib/useIncidentRankings';
import { getUiText, LANG_STORAGE_KEY, type AppLang } from '@/lib/i18n';
import { exportIncidentsCsv } from '@/lib/exportCsv';

const IncidentMap = dynamic(() => import('./IncidentMap'), {
  ssr: false,
  loading: () => <div className="map-canvas" />,
});

interface DashboardClientProps {
  initialIncidents: IncidentItem[];
  /** Laporan ganda yang disembunyikan dari statistik (transparansi). */
  duplicatesHidden?: number;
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

function subscribeTheme(onStoreChange: () => void) {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  return () => observer.disconnect();
}

function getThemeSnapshot(): 'dark' | 'light' {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function getServerThemeSnapshot(): 'dark' | 'light' {
  return DASHBOARD_CONFIG.defaultTheme;
}

function subscribeLang(onStoreChange: () => void) {
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['lang'],
  });
  return () => observer.disconnect();
}

function getLangSnapshot(): AppLang {
  return document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'id';
}

function getServerLangSnapshot(): AppLang {
  return 'id';
}

function subscribeNoop() {
  return () => {};
}

function getEmbedSnapshot(): boolean {
  return new URLSearchParams(window.location.search).get('embed') === '1';
}

function getServerEmbedSnapshot(): boolean {
  return false;
}

function getOriginSnapshot(): string {
  return window.location.origin + window.location.pathname;
}

function getServerOriginSnapshot(): string {
  return 'https://mapping-damkar-cirebon.vercel.app/';
}

export default function DashboardClient({
  initialIncidents,
  duplicatesHidden = 0,
  fetchError,
}: DashboardClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // Tema awal sudah diterapkan oleh skrip di layout.tsx (sebelum render).
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);
  const lang = useSyncExternalStore(subscribeLang, getLangSnapshot, getServerLangSnapshot);
  const t = getUiText(lang);
  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    incident: IncidentItem;
    nonce: number;
  } | null>(null);
  const [resetViewNonce, setResetViewNonce] = useState(0);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [embedCopied, setEmbedCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('peta');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const isEmbed = useSyncExternalStore(subscribeNoop, getEmbedSnapshot, getServerEmbedSnapshot);
  const pageUrl = useSyncExternalStore(subscribeNoop, getOriginSnapshot, getServerOriginSnapshot);
  const embedUrl = `${pageUrl}${pageUrl.includes('?') ? '&' : '?'}embed=1`;
  const embedSnippet = `<iframe src="${embedUrl}" width="100%" height="640" style="border:0;border-radius:12px" loading="lazy" title="Peta Kejadian Kebakaran Kota Cirebon"></iframe>`;

  const handleCopyEmbed = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setEmbedCopied(true);
      window.setTimeout(() => setEmbedCopied(false), 2000);
    } catch {
      setEmbedCopied(false);
    }
  }, [embedSnippet]);

  const [filters, setFilters] = useState<IncidentFilterState>(EMPTY_FILTERS);

  const aboutRef = useRef<HTMLDivElement>(null);
  const aboutTitleId = useId();
  useDialogA11y(aboutOpen, () => setAboutOpen(false), aboutRef);

  // Escape & focus-trap filter sheet ditangani di IncidentFilters (useDialogA11y).
  useEffect(() => {
    if (!filterSheetOpen) return;
    const handleResize = () => {
      if (window.innerWidth >= 1024) setFilterSheetOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [filterSheetOpen]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    try {
      localStorage.setItem('damkar-theme', next);
    } catch {
      /* penyimpanan diblokir (mis. mode privat): tema tetap berlaku untuk sesi ini */
    }
    document.documentElement.setAttribute('data-theme', next);
  };

  const toggleLang = () => {
    const next: AppLang = lang === 'id' ? 'en' : 'id';
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      /* abaikan bila penyimpanan diblokir */
    }
    document.documentElement.setAttribute('lang', next);
  };

  const handleRefresh = async () => {
    try {
      await fetch('/api/revalidate', { method: 'POST', cache: 'no-store' });
    } catch {
      /* tetap lanjut refresh bila endpoint revalidate sedang tidak terjangkau */
    }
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

  // Zoom out melepas filter wilayah (perilaku lama), tetapi kini diberi tahu + bisa diurungkan.
  const filtersRef = useRef(filters);
  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);
  const [releaseToast, setReleaseToast] = useState<{ message: string; restore: IncidentFilterState } | null>(null);

  useEffect(() => {
    if (!releaseToast) return;
    const t = setTimeout(() => setReleaseToast(null), 8000);
    return () => clearTimeout(t);
  }, [releaseToast]);

  const handleZoomOutClearFilter = useCallback(
    (level: 'desa' | 'kecamatan' | 'kabupaten') => {
      const prev = filtersRef.current;
      let next: IncidentFilterState = prev;
      let message = '';

      if (level === 'desa') {
        if (!prev.desa) return;
        next = { ...prev, desa: '' };
        message = `Filter Kel/Desa ${prev.desa} dilepas`;
      } else if (level === 'kecamatan') {
        if (!prev.kecamatan && !prev.desa) return;
        next = { ...prev, kecamatan: '', desa: '' };
        message = prev.kecamatan ? `Filter Kec. ${prev.kecamatan} dilepas` : `Filter Kel/Desa ${prev.desa} dilepas`;
      } else {
        if (!prev.kabupaten && !prev.kecamatan && !prev.desa) return;
        next = { ...prev, province: '', kabupaten: '', kecamatan: '', desa: '' };
        message = `Filter wilayah ${prev.kabupaten || prev.kecamatan || prev.desa} dilepas`;
      }

      setFilters(next);
      setReleaseToast({ message, restore: prev });
    },
    [setFilters, setReleaseToast]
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
  }, [setSelectedIncident, setFocusRequest, setMobileTab]);

  const filtered = useMemo(
    () => filterIncidents(initialIncidents, filters),
    [initialIncidents, filters]
  );

  // Peringkat dihitung sekali dan dipakai bersama KPI (IncidentFilters) & ringkasan Top 3 ini.
  const rankings = useIncidentRankings(initialIncidents, filtered, filters);

  const topSummary = useMemo(() => {
    const topKec = rankings.kecRanking.slice(0, 3).map((r) => [r.name, r.count] as const);
    const topDesa = rankings.desaRanking.slice(0, 3).map((r) => [r.name, r.count] as const);
    // Penyebab dominan = yang diketahui; "Belum Diketahui"/"Lainnya" jadi catatan persentase terpisah.
    const causeSplit = splitCauses(rankings.causeRanking, filtered.length);
    const topCauses = causeSplit.known.slice(0, 3).map((r) => [r.name, r.count] as const);

    return {
      topKec,
      maxKec: topKec[0]?.[1] || 1,
      topDesa,
      maxDesa: topDesa[0]?.[1] || 1,
      topCauses,
      maxCause: topCauses[0]?.[1] || 1,
      causeFootnote: causeFootnote(causeSplit),
    };
  }, [rankings, filtered.length]);

  const hasTopSummary =
    topSummary.topKec.length > 0 ||
    topSummary.topDesa.length > 0 ||
    topSummary.topCauses.length > 0 ||
    topSummary.causeFootnote !== '';

  const statsHeader = useMemo(() => {
    const inArea = initialIncidents.filter((i) => i.isInServiceArea).length;
    const outArea = initialIncidents.filter(
      (i) => i.lat !== null && i.lng !== null && !i.isInServiceArea
    ).length;
    const latestSync = initialIncidents.find((i) => i.lastSync)?.lastSync || '';
    return { inArea, outArea, latestSync };
  }, [initialIncidents]);

  const metaText = [
    lang === 'en'
      ? `${statsHeader.inArea} of ${initialIncidents.length} incidents mapped`
      : `${statsHeader.inArea} dari ${initialIncidents.length} kejadian terpetakan`,
    statsHeader.outArea > 0
      ? lang === 'en'
        ? `${statsHeader.outArea} outside service area`
        : `${statsHeader.outArea} titik di luar area layanan`
      : '',
    statsHeader.latestSync
      ? lang === 'en'
        ? `Updated ${statsHeader.latestSync} WIB`
        : `Data per ${statsHeader.latestSync} WIB`
      : '',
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
    { id: 'peta', label: t.tabMap, icon: <IconMap /> },
    { id: 'statistik', label: t.tabStats, icon: <IconStats /> },
    { id: 'daftar', label: t.tabList, icon: <IconList />, count: filtered.length },
  ];

  return (
    <div className={isEmbed ? 'app-shell app-shell--embed' : 'app-shell'}>
      <header className="topbar">
        <div className="topbar-brand">
          <div className="topbar-logo" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="" width={36} height={36} />
          </div>
          <div>
            <h1 className="topbar-title">
              <span className="topbar-title-full">{t.titleFull}</span>
              <span className="topbar-title-short">{t.titleShort}</span>
            </h1>
            <p className="topbar-subtitle">
              <span className="live-dot" aria-hidden="true" />
              <span>{metaText}</span>
            </p>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="topbar-btn topbar-btn--lang"
            onClick={toggleLang}
            aria-label={lang === 'id' ? 'Switch language to English' : 'Ganti bahasa ke Indonesia'}
            title={lang === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <span>{lang.toUpperCase()}</span>
          </button>

          {!isEmbed && (
            <button
              type="button"
              className="topbar-btn topbar-btn--icon"
              onClick={() => setAboutOpen(true)}
              aria-label={t.aboutAria}
              title={t.aboutTitle}
            >
              <span aria-hidden="true">i</span>
            </button>
          )}

          <button
            type="button"
            className="topbar-btn"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? t.themeToDark : t.themeToLight}
          >
            {theme === 'light' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="5" />
                <path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" />
              </svg>
            )}
            <span className="btn-label">{theme === 'light' ? t.themeDark : t.themeLight}</span>
          </button>

          {!isEmbed && (
            <button
              type="button"
              className="topbar-btn"
              disabled={filtered.length === 0}
              onClick={() => exportIncidentsCsv(filtered, lang)}
              aria-label={lang === 'en' ? 'Export filtered data to CSV' : 'Ekspor data terfilter ke CSV'}
              title={
                lang === 'en'
                  ? `Export ${filtered.length} filtered incidents to CSV`
                  : `Ekspor ${filtered.length} kejadian terfilter ke CSV`
              }
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span className="btn-label">{lang === 'en' ? 'Export CSV' : 'Ekspor CSV'}</span>
            </button>
          )}

          {isEmbed ? (
            <a
              href={pageUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="topbar-btn topbar-btn--link"
            >
              {lang === 'en' ? 'Open full ↗' : 'Buka penuh ↗'}
            </a>
          ) : (
            <button
              type="button"
              className="topbar-btn topbar-btn--primary"
              disabled={isPending}
              onClick={handleRefresh}
              aria-label={t.reloadAria}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M23 4v6h-6M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              <span className="btn-label">{isPending ? t.reloading : t.reload}</span>
            </button>
          )}
        </div>
      </header>

      {fetchError && (
        <div className="error-banner" role="alert">
          <span>
            <strong>{t.fetchErrorTitle}</strong> {fetchError}
          </span>
          <button
            type="button"
            className="error-banner-retry"
            onClick={handleRefresh}
            disabled={isPending}
          >
            {isPending ? t.reloading : t.retry}
          </button>
        </div>
      )}

      <div className="mobile-toolbar">
        <button
          type="button"
          className="toolbar-filter-btn"
          aria-haspopup="dialog"
          onClick={() => setFilterSheetOpen(true)}
        >
          <span>{t.filterBtn}</span>
          {activeFilterCount > 0 && (
            <span className="toolbar-badge" aria-label={t.activeFiltersAria(activeFilterCount)}>
              {activeFilterCount}
            </span>
          )}
        </button>
        {activeFilterCount > 0 && (
          <button type="button" className="toolbar-reset" onClick={() => applyFilters(EMPTY_FILTERS)}>
            ↻ {t.resetBtn}
          </button>
        )}
        <span className="toolbar-count" role="status">
          {t.incidentsCount(filtered.length)}
        </span>
      </div>

      <div className="workspace" data-tab={mobileTab}>
        <aside className="sidebar-panel">
          <div className="sidebar-sticky-top">
            <p className="sidebar-meta">
              {metaText}
              {duplicatesHidden > 0 &&
                (lang === 'en'
                  ? ` · ${duplicatesHidden} duplicate reports hidden`
                  : ` · ${duplicatesHidden} laporan ganda disembunyikan`)}
            </p>
            <IncidentFilters
              allIncidents={initialIncidents}
              filteredIncidents={filtered}
              filters={filters}
              rankings={rankings}
              lang={lang}
              onChange={applyFilters}
              sheetOpen={filterSheetOpen}
              onSheetOpenChange={setFilterSheetOpen}
              onZoomToIncident={handleZoomToIncident}
            />

            {hasTopSummary && (
              <>
                {/* Mobile/tablet (< 1024px): selalu terbuka di tab Statistik */}
                <StatsSummary summary={topSummary} className="mobile-stats-summary" lang={lang} />

                {/* Desktop (≥ 1024px): panel lipat agar sidebar tidak penuh */}
                <details className="desktop-stats-summary">
                  <summary>{t.topSummaryTitle}</summary>
                  <StatsSummary summary={topSummary} className="stats-summary-body" lang={lang} />
                </details>
              </>
            )}
          </div>

          <div className="sidebar-list-scroll">
            <IncidentList
              incidents={filtered}
              selectedId={selectedIncident?.id || null}
              onSelect={handleZoomToIncident}
              lang={lang}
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
              lang={lang}
              onSelectIncident={(item) => setSelectedIncident(item)}
              onSelectKecamatan={handleMapSelectKecamatan}
              onSelectKabupaten={handleMapSelectKabupaten}
              onSelectDesa={handleMapSelectDesa}
              onZoomOutClearFilter={handleZoomOutClearFilter}
            />

          {releaseToast && (
            <div className="map-toast" role="status">
              <span>{releaseToast.message}</span>
              <button
                type="button"
                onClick={() => {
                  setFilters(releaseToast.restore);
                  setReleaseToast(null);
                }}
              >
                {t.undo}
              </button>
              <button type="button" aria-label={t.dismissToast} onClick={() => setReleaseToast(null)}>
                ✕
              </button>
            </div>
          )}
          </div>

          <IncidentDetailCard
            key={selectedIncident?.id ?? 'none'}
            incident={selectedIncident}
            onClose={() => setSelectedIncident(null)}
            lang={lang}
          />
        </main>
      </div>

      <nav className="mobile-tabbar" aria-label={lang === 'en' ? 'Choose view' : 'Pilih tampilan'}>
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
        <div className="kpi-modal-backdrop" onClick={() => setAboutOpen(false)}>
          <div
            ref={aboutRef}
            className="kpi-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby={aboutTitleId}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="kpi-modal-header">
              <h3 id={aboutTitleId} className="kpi-modal-title">
                {lang === 'en'
                  ? 'About & System Architecture'
                  : 'Tentang Situs & Arsitektur Sistem'}
              </h3>
              <button
                type="button"
                className="detail-close-btn"
                onClick={() => setAboutOpen(false)}
                aria-label={lang === 'en' ? 'Close' : 'Tutup'}
              >
                ✕
              </button>
            </div>

            <div className="kpi-modal-body">
              <div className="about-item">
                <strong>{lang === 'en' ? 'Web Application Framework' : 'Kerangka Aplikasi Web'}</strong>
                <p>
                  {lang === 'en'
                    ? 'Next.js (App Router) & TypeScript for server-side data processing and a responsive interface with light/dark mode.'
                    : 'Next.js (App Router) & TypeScript untuk pemrosesan data sisi server dan antarmuka responsif mode terang/gelap.'}
                </p>
              </div>

              <div className="about-item">
                <strong>{lang === 'en' ? 'Map & Administrative Boundaries' : 'Peta & Batas Administratif'}</strong>
                <p>
                  {lang === 'en'
                    ? 'Leaflet.js with OpenStreetMap (OSM) basemap, Kota Cirebon boundary polygons (5 districts & villages; Kab. Cirebon = BKO), unified visual layer dropdown (Region Color / Heatmap / Plain), Label dropdown (Full / Count / Hide), and active area indicator badge.'
                    : 'Leaflet.js dengan peta dasar OpenStreetMap (OSM), poligon batas Kota Cirebon (5 kecamatan & kelurahan; Kab. Cirebon = BKO), dropdown Tampilan (Warna Wilayah / Heatmap / Polos), dropdown Label (Full / Count / Hide), serta badge wilayah aktif di atas peta.'}
                </p>
              </div>

              <div className="about-item">
                <strong>{lang === 'en' ? 'Analytics, SPM & Export' : 'Statistik, SPM & Ekspor'}</strong>
                <p>
                  {lang === 'en'
                    ? 'Grouped filters (Time, Area, collapsible Incident Filters), City vs BKO breakdown, loss completeness pills, SPM ≤ 15 min response compliance badge, coordinate/date accuracy badges in the detail drawer, paginated incident list (20 per batch), and clean ISO-dated CSV export.'
                    : 'Filter berkelompok (Waktu, Wilayah, dan Filter Lanjutan lipat), rincian Kota vs Kab/BKO, indikator kelengkapan kerugian, badge kepatuhan SPM ≤ 15 menit, badge sumber titik/tanggal di panel detail, daftar bertahap (20 per halaman), serta ekspor CSV rapi berformat tanggal YYYY-MM-DD.'}
                </p>
              </div>

              <div className="about-item">
                <strong>{lang === 'en' ? 'Data Flow & Backend Automation' : 'Alur Data & Otomasi Backend'}</strong>
                <p>
                  {lang === 'en'
                    ? 'Google Forms → Google Sheets → Google Apps Script for map link coordinate extraction, 45 km service-radius validation, and automatic PII scrubbing before publication.'
                    : 'Google Forms → Google Sheets → Google Apps Script untuk ekstraksi koordinat tautan peta, validasi radius wilayah 45 km, serta penyaringan otomatis kolom pribadi (PII) sebelum dipublikasikan.'}
                </p>
              </div>

              <div className="about-item">
                <strong>{lang === 'en' ? 'AI Classification & Normalization' : 'Klasifikasi & Normalisasi AI'}</strong>
                <p>
                  {lang === 'en' ? (
                    <>
                      Google Gemini API (<code>gemini-3.5-flash-lite</code>) is used to standardize
                      village/district/city names, suspected cause categories, burned objects, and
                      estimated loss conversion in Rupiah.
                    </>
                  ) : (
                    <>
                      Google Gemini API (<code>gemini-3.5-flash-lite</code>) digunakan untuk
                      menyeragamkan pembagian kelurahan/kecamatan/kabupaten, kategori dugaan
                      penyebab, objek terbakar, dan konversi taksiran kerugian Rupiah.
                    </>
                  )}
                </p>
              </div>

              <div className="about-item">
                <strong>
                  {lang === 'en' ? 'Embed on Another Website' : 'Cara Embed di Situs Lain'}
                </strong>
                <ol className="about-embed-steps">
                  <li>
                    {lang === 'en'
                      ? 'Deploy this dashboard over HTTPS so it can be embedded in other sites.'
                      : 'Pastikan situs peta ini sudah online (HTTPS) agar bisa dibuka di situs lain.'}
                  </li>
                  <li>
                    {lang === 'en'
                      ? 'Copy the iframe snippet below and paste it into your HTML/CMS page.'
                      : 'Salin kode iframe di bawah, lalu tempel di halaman HTML/CMS situs tujuan.'}
                  </li>
                  <li>
                    {lang === 'en'
                      ? 'Keep ?embed=1 in the URL for the compact header with an Open full link.'
                      : 'Biarkan parameter ?embed=1 agar tampilan header ringkas dan ada tombol Buka penuh.'}
                  </li>
                </ol>
                <pre className="about-embed-code">
                  <code>{embedSnippet}</code>
                </pre>
                <div className="about-embed-actions">
                  <button
                    type="button"
                    className="about-copy-btn"
                    onClick={handleCopyEmbed}
                  >
                    {embedCopied
                      ? lang === 'en'
                        ? 'Copied ✓'
                        : 'Tersalin ✓'
                      : lang === 'en'
                        ? 'Copy iframe code'
                        : 'Salin kode iframe'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}