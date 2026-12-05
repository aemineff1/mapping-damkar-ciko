'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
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
  const [isPending, startTransition] = useTransition();
  const [theme, setTheme] = useState<'dark' | 'light'>(DASHBOARD_CONFIG.defaultTheme);
  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null);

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
              setFilters(next);
              setSelectedIncident(null);
            }}
          />

          <IncidentList
            incidents={filtered}
            selectedId={selectedIncident?.id || null}
            onSelect={(item) => setSelectedIncident(item)}
          />
        </aside>

        <main className="map-stage">
          <div className="map-wrapper">
            <IncidentMap
              incidents={filtered}
              selectedIncident={selectedIncident}
              theme={theme}
              onSelectIncident={(item) => setSelectedIncident(item)}
            />
          </div>

          <IncidentDetailCard
            incident={selectedIncident}
            onClose={() => setSelectedIncident(null)}
          />
        </main>
      </div>
    </div>
  );
}