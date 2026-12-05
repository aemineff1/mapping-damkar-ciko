'use client';

import React, { useMemo, useState } from 'react';
import {
  CAUSE_OPTIONS,
  IncidentFilterState,
  IncidentItem,
  OBJECT_OPTIONS,
} from '@/lib/types';
import {
  formatShortRupiah,
  ORDERED_MONTHS,
  SHORT_MONTH_NAMES,
} from '@/lib/incidentUtils';

interface IncidentFiltersProps {
  allIncidents: IncidentItem[];
  filteredIncidents: IncidentItem[];
  filters: IncidentFilterState;
  onChange: (next: IncidentFilterState) => void;
}

export default function IncidentFilters({
  allIncidents,
  filteredIncidents,
  filters,
  onChange,
}: IncidentFiltersProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const mappedCount = useMemo(
    () =>
      filteredIncidents.filter(
        (i) => i.isInServiceArea && i.lat !== null && i.lng !== null
      ).length,
    [filteredIncidents]
  );

  // 6 KPI Cards
  const kpi = useMemo(() => {
    const kecMap: Record<string, number> = {};
    const causeMap: Record<string, number> = {};
    const monthYearMap: Record<string, { label: string; count: number }> = {};
    const responseTimes: number[] = [];
    let totalLoss = 0;

    filteredIncidents.forEach((item) => {
      if (item.kecamatan) {
        kecMap[item.kecamatan] = (kecMap[item.kecamatan] || 0) + 1;
      }
      if (item.penyebabRapih) {
        causeMap[item.penyebabRapih] = (causeMap[item.penyebabRapih] || 0) + 1;
      }
      if (item.year && item.month && SHORT_MONTH_NAMES[item.month]) {
        const key = `${item.year}-${item.month}`;
        if (!monthYearMap[key]) {
          monthYearMap[key] = {
            label: `${SHORT_MONTH_NAMES[item.month]} ${item.year}`,
            count: 0,
          };
        }
        monthYearMap[key].count++;
      }
      if (item.waktuKeTkpMenit !== null) {
        responseTimes.push(item.waktuKeTkpMenit);
      }
      totalLoss += item.kerugianNominal;
    });

    const topKec = Object.entries(kecMap).sort((a, b) => b[1] - a[1])[0];
    const topCause = Object.entries(causeMap).sort((a, b) => b[1] - a[1])[0];
    const topMonth = Object.values(monthYearMap).sort((a, b) => b.count - a.count)[0];

    let medianResponse = '-';
    if (responseTimes.length > 0) {
      responseTimes.sort((a, b) => a - b);
      const mid = Math.floor(responseTimes.length / 2);
      const medVal =
        responseTimes.length % 2 !== 0
          ? responseTimes[mid]
          : Math.round((responseTimes[mid - 1] + responseTimes[mid]) / 2);
      medianResponse = `${medVal} mnt`;
    }

    return {
      total: `${filteredIncidents.length} Kejadian`,
      kerugian: formatShortRupiah(totalLoss),
      medianTkp: medianResponse,
      kecamatan: topKec ? `${topKec[0]} (${topKec[1]})` : '-',
      bulanPuncak: topMonth ? `${topMonth.label} (${topMonth.count})` : '-',
      penyebab: topCause ? `${topCause[0]} (${topCause[1]})` : '-',
    };
  }, [filteredIncidents]);

  const yearOptions = useMemo(() => {
    const set = new Set<string>();
    allIncidents.forEach((i) => i.year && set.add(i.year));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [allIncidents]);

  const provinceOptions = useMemo(() => {
    const set = new Set<string>();
    allIncidents.forEach((i) => i.provinsi && set.add(i.provinsi));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allIncidents]);

  const kabupatenOptions = useMemo(() => {
    const set = new Set<string>();
    allIncidents.forEach((i) => {
      if (filters.province && i.provinsi !== filters.province) return;
      if (i.kabupaten) set.add(i.kabupaten);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allIncidents, filters.province]);

  const kecamatanOptions = useMemo(() => {
    const set = new Set<string>();
    allIncidents.forEach((i) => {
      if (filters.province && i.provinsi !== filters.province) return;
      if (filters.kabupaten && i.kabupaten !== filters.kabupaten) return;
      if (i.kecamatan) set.add(i.kecamatan);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allIncidents, filters.province, filters.kabupaten]);

  const desaOptions = useMemo(() => {
    const set = new Set<string>();
    allIncidents.forEach((i) => {
      if (filters.province && i.provinsi !== filters.province) return;
      if (filters.kabupaten && i.kabupaten !== filters.kabupaten) return;
      if (filters.kecamatan && i.kecamatan !== filters.kecamatan) return;
      if (i.desa) set.add(i.desa);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allIncidents, filters.province, filters.kabupaten, filters.kecamatan]);

  // Handler Wilayah 2 Arah (Top-Down & Bottom-Up Auto-Fill Induk)
  const handleProvinceChange = (nextProv: string) => {
    onChange({
      ...filters,
      province: nextProv,
      kabupaten: '',
      kecamatan: '',
      desa: '',
    });
  };

  const handleKabupatenChange = (nextKab: string) => {
    if (!nextKab) {
      onChange({ ...filters, kabupaten: '', kecamatan: '', desa: '' });
      return;
    }

    const matches = allIncidents.filter((i) => i.kabupaten === nextKab);
    const provs = new Set(matches.map((m) => m.provinsi).filter(Boolean));
    const autoProv =
      filters.province || (provs.size === 1 ? Array.from(provs)[0] : '');

    onChange({
      ...filters,
      province: autoProv,
      kabupaten: nextKab,
      kecamatan: '',
      desa: '',
    });
  };

  const handleKecamatanChange = (nextKec: string) => {
    if (!nextKec) {
      onChange({ ...filters, kecamatan: '', desa: '' });
      return;
    }

    let matches = allIncidents.filter(
      (i) =>
        i.kecamatan === nextKec &&
        (!filters.province || i.provinsi === filters.province) &&
        (!filters.kabupaten || i.kabupaten === filters.kabupaten)
    );
    if (matches.length === 0) {
      matches = allIncidents.filter((i) => i.kecamatan === nextKec);
    }

    const kabs = new Set(matches.map((m) => m.kabupaten).filter(Boolean));
    const provs = new Set(matches.map((m) => m.provinsi).filter(Boolean));

    const autoKab =
      filters.kabupaten || (kabs.size === 1 ? Array.from(kabs)[0] : '');
    const autoProv =
      filters.province || (provs.size === 1 ? Array.from(provs)[0] : '');

    onChange({
      ...filters,
      province: autoProv,
      kabupaten: autoKab,
      kecamatan: nextKec,
      desa: '',
    });
  };

  const handleDesaChange = (nextDesa: string) => {
    if (!nextDesa) {
      onChange({ ...filters, desa: '' });
      return;
    }

    let matches = allIncidents.filter(
      (i) =>
        i.desa === nextDesa &&
        (!filters.province || i.provinsi === filters.province) &&
        (!filters.kabupaten || i.kabupaten === filters.kabupaten) &&
        (!filters.kecamatan || i.kecamatan === filters.kecamatan)
    );
    if (matches.length === 0) {
      matches = allIncidents.filter((i) => i.desa === nextDesa);
    }

    const kecs = new Set(matches.map((m) => m.kecamatan).filter(Boolean));
    const kabs = new Set(matches.map((m) => m.kabupaten).filter(Boolean));
    const provs = new Set(matches.map((m) => m.provinsi).filter(Boolean));

    const autoKec =
      filters.kecamatan || (kecs.size === 1 ? Array.from(kecs)[0] : '');
    const autoKab =
      filters.kabupaten || (kabs.size === 1 ? Array.from(kabs)[0] : '');
    const autoProv =
      filters.province || (provs.size === 1 ? Array.from(provs)[0] : '');

    onChange({
      ...filters,
      province: autoProv,
      kabupaten: autoKab,
      kecamatan: autoKec,
      desa: nextDesa,
    });
  };

  const hasActiveFilter = Boolean(
    filters.year ||
      filters.month ||
      filters.province ||
      filters.kabupaten ||
      filters.kecamatan ||
      filters.desa ||
      filters.cause ||
      filters.object ||
      filters.lossMode !== 'all'
  );

  const handleReset = () => {
    onChange({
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
  };

  return (
    <section className="filter-box" aria-label="Filter dan Statistik">
      <div className="filter-header-row">
        <span className="filter-header-title">FILTER ({mappedCount} TITIK PETA)</span>
        <div className="filter-header-actions">
          <button
            type="button"
            className="filter-reset-link"
            disabled={!hasActiveFilter}
            onClick={handleReset}
          >
            ↻ Reset
          </button>
          <button
            type="button"
            className="filter-mobile-btn"
            onClick={() => setMobileOpen((p) => !p)}
          >
            {mobileOpen ? 'Tutup Filter' : 'Filter'}
          </button>
        </div>
      </div>

      {/* 6 Kartu KPI */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Kejadian</div>
          <div className="kpi-value">{kpi.total}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Taksiran Kerugian</div>
          <div className="kpi-value kpi-value--emerald">{kpi.kerugian}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Median Waktu ke TKP</div>
          <div className="kpi-value kpi-value--blue">{kpi.medianTkp}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Kecamatan Terbanyak</div>
          <div className="kpi-value kpi-value--red" title={kpi.kecamatan}>
            {kpi.kecamatan}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Bulan Puncak</div>
          <div className="kpi-value kpi-value--blue">{kpi.bulanPuncak}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Penyebab Terbanyak</div>
          <div className="kpi-value kpi-value--amber" title={kpi.penyebab}>
            {kpi.penyebab}
          </div>
        </div>
      </div>

      {/* 9 Dropdown Filter */}
      <div className={`filter-controls ${mobileOpen ? 'filter-controls--open' : ''}`}>
        <select
          className="filter-select"
          aria-label="Filter Tahun"
          value={filters.year}
          onChange={(e) => onChange({ ...filters, year: e.target.value })}
        >
          <option value="">Semua Tahun</option>
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Filter Bulan"
          value={filters.month}
          onChange={(e) => onChange({ ...filters, month: e.target.value })}
        >
          <option value="">Semua Bulan</option>
          {ORDERED_MONTHS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Filter Provinsi"
          value={filters.province}
          onChange={(e) => handleProvinceChange(e.target.value)}
        >
          <option value="">Semua Provinsi</option>
          {provinceOptions.map((prov) => (
            <option key={prov} value={prov}>
              {prov}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Filter Kota atau Kabupaten"
          value={filters.kabupaten}
          onChange={(e) => handleKabupatenChange(e.target.value)}
        >
          <option value="">Semua Kota / Kab</option>
          {kabupatenOptions.map((kab) => (
            <option key={kab} value={kab}>
              {kab}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Filter Kecamatan"
          value={filters.kecamatan}
          onChange={(e) => handleKecamatanChange(e.target.value)}
        >
          <option value="">Semua Kecamatan</option>
          {kecamatanOptions.map((kec) => (
            <option key={kec} value={kec}>
              {kec}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Filter Kelurahan atau Desa"
          value={filters.desa}
          onChange={(e) => handleDesaChange(e.target.value)}
        >
          <option value="">Semua Kel. / Desa</option>
          {desaOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Filter Dugaan Penyebab"
          value={filters.cause}
          onChange={(e) => onChange({ ...filters, cause: e.target.value })}
        >
          <option value="">Semua Dugaan</option>
          {CAUSE_OPTIONS.map((cause) => (
            <option key={cause} value={cause}>
              {cause}
            </option>
          ))}
        </select>

        <select
          className="filter-select"
          aria-label="Filter Objek Terbakar"
          value={filters.object}
          onChange={(e) => onChange({ ...filters, object: e.target.value })}
        >
          <option value="">Semua Objek</option>
          {OBJECT_OPTIONS.map((obj) => (
            <option key={obj} value={obj}>
              {obj}
            </option>
          ))}
        </select>

        <select
          className="filter-select filter-span-2"
          aria-label="Filter Kerugian"
          value={filters.lossMode}
          onChange={(e) =>
            onChange({
              ...filters,
              lossMode: e.target.value as IncidentFilterState['lossMode'],
            })
          }
        >
          <option value="all">Semua Kerugian</option>
          <option value="with_loss">Ada Taksiran Kerugian</option>
          <option value="no_loss">Tanpa / Nihil Kerugian</option>
        </select>
      </div>
    </section>
  );
}