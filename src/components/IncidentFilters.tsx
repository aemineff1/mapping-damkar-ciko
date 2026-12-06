'use client';

import React, { useId, useMemo, useRef, useState } from 'react';
import {
  CAUSE_OPTIONS,
  IncidentFilterState,
  IncidentItem,
  OBJECT_OPTIONS,
} from '@/lib/types';
import {
  formatShortRupiah,
  FULL_MONTH_NAMES,
  ORDERED_MONTHS,
  SHORT_MONTH_NAMES,
} from '@/lib/incidentUtils';
import { useDialogA11y } from '@/lib/useDialogA11y';
import type { IncidentRankings } from '@/lib/useIncidentRankings';

interface IncidentFiltersProps {
  allIncidents: IncidentItem[];
  filteredIncidents: IncidentItem[];
  filters: IncidentFilterState;
  /** Peringkat kecamatan/desa/penyebab dari useIncidentRankings (satu sumber dengan Top 3 mobile). */
  rankings: IncidentRankings;
  onChange: (next: IncidentFilterState) => void;
  /** Bottom sheet filter (ponsel/tablet). Di desktop kontrol filter tampil langsung di sidebar. */
  sheetOpen: boolean;
  onSheetOpenChange: (open: boolean) => void;
  onZoomToIncident: (item: IncidentItem) => void;
}

type ActiveKpiModal = 'response' | 'kecamatan' | 'desa' | 'cause' | 'month' | null;

export default function IncidentFilters({
  allIncidents,
  filteredIncidents,
  filters,
  rankings,
  onChange,
  sheetOpen,
  onSheetOpenChange,
  onZoomToIncident,
}: IncidentFiltersProps) {
  const [activeModal, setActiveModal] = useState<ActiveKpiModal>(null);

  const modalRef = useRef<HTMLDivElement>(null);
  const modalTitleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheetTitleId = useId();
  useDialogA11y(activeModal !== null, () => setActiveModal(null), modalRef);
  useDialogA11y(sheetOpen, () => onSheetOpenChange(false), sheetRef);

  const mappedCount = useMemo(
    () =>
      filteredIncidents.filter(
        (i) => i.isInServiceArea && i.lat !== null && i.lng !== null
      ).length,
    [filteredIncidents]
  );

  // Statistik lengkap untuk kartu KPI & modal rincian saat kartu diklik
  const stats = useMemo(() => {
    const monthYearMap: Record<
      string,
      { year: string; month: string; label: string; count: number; loss: number }
    > = {};
    const yearBreakdownMap: Record<string, { count: number; loss: number }> = {};
    const responseItems: { item: IncidentItem; minutes: number }[] = [];
    let totalLoss = 0;
    let lossCount = 0;

    // Peringkat kecamatan/desa/penyebab berasal dari `rankings` (useIncidentRankings).
    // Statistik lain mengikuti data terfilter aktif
    filteredIncidents.forEach((item) => {
      if (item.year && item.month && SHORT_MONTH_NAMES[item.month]) {
        const key = `${item.year}-${item.month}`;
        if (!monthYearMap[key]) {
          monthYearMap[key] = {
            year: item.year,
            month: item.month,
            label: `${FULL_MONTH_NAMES[item.month]} ${item.year}`,
            count: 0,
            loss: 0,
          };
        }
        monthYearMap[key].count++;
        monthYearMap[key].loss += item.kerugianNominal;
      }

      if (item.year) {
        if (!yearBreakdownMap[item.year]) {
          yearBreakdownMap[item.year] = { count: 0, loss: 0 };
        }
        yearBreakdownMap[item.year].count++;
        yearBreakdownMap[item.year].loss += item.kerugianNominal;
      }

      if (item.waktuKeTkpMenit !== null) {
        responseItems.push({ item, minutes: item.waktuKeTkpMenit });
      }

      totalLoss += item.kerugianNominal;
      if (item.hasKerugian) lossCount++;
    });

    const monthRanking = Object.values(monthYearMap).sort((a, b) => b.count - a.count);
    const yearRanking = Object.entries(yearBreakdownMap)
      .map(([year, d]) => ({ year, ...d }))
      .sort((a, b) => b.year.localeCompare(a.year));

    responseItems.sort((a, b) => a.minutes - b.minutes);
    const fastest = responseItems[0] || null;
    const slowest = responseItems[responseItems.length - 1] || null;

    let avgResponse = '-';
    let medianResponse = '-';
    let avgMinutes: number | null = null;
    if (responseItems.length > 0) {
      const sum = responseItems.reduce((acc, r) => acc + r.minutes, 0);
      avgMinutes = Math.round(sum / responseItems.length);
      avgResponse = `${avgMinutes} mnt`;

      const mid = Math.floor(responseItems.length / 2);
      const medVal =
        responseItems.length % 2 !== 0
          ? responseItems[mid].minutes
          : Math.round((responseItems[mid - 1].minutes + responseItems[mid].minutes) / 2);
      medianResponse = `${medVal} mnt`;
    }

    let monthCardLabel = 'Bulan Puncak';
    let monthCardCount: number | null = null;
    let monthCardSub = '';
    if (filters.month && FULL_MONTH_NAMES[filters.month]) {
      monthCardLabel = 'Bulan Terpilih';
      const monthName = FULL_MONTH_NAMES[filters.month];
      monthCardCount = filteredIncidents.length;
      monthCardSub = filters.year ? `${monthName} ${filters.year}` : monthName;
    } else if (monthRanking[0]) {
      monthCardCount = monthRanking[0].count;
      monthCardSub = monthRanking[0].label;
    }

    return {
      kerugian: formatShortRupiah(totalLoss),
      lossCount,
      avgResponse,
      avgMinutes,
      medianResponse,
      fastest,
      slowest,
      responseCount: responseItems.length,
      kecRanking: rankings.kecRanking,
      kecBaseTotal: rankings.kecBaseTotal,
      desaRanking: rankings.desaRanking,
      desaBaseTotal: rankings.desaBaseTotal,
      causeRanking: rankings.causeRanking,
      monthRanking,
      yearRanking,
      monthCardLabel,
      monthCardCount,
      monthCardSub,
    };
  }, [
    filteredIncidents,
    rankings,
    filters.month,
    filters.year,
  ]);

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

    onChange({
      ...filters,
      province: filters.province || (provs.size === 1 ? Array.from(provs)[0] : ''),
      kabupaten: filters.kabupaten || (kabs.size === 1 ? Array.from(kabs)[0] : ''),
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

    onChange({
      ...filters,
      province: filters.province || (provs.size === 1 ? Array.from(provs)[0] : ''),
      kabupaten: filters.kabupaten || (kabs.size === 1 ? Array.from(kabs)[0] : ''),
      kecamatan: filters.kecamatan || (kecs.size === 1 ? Array.from(kecs)[0] : ''),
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

  const noData = allIncidents.length === 0;
  const topKec = stats.kecRanking[0];
  const topDesa = stats.desaRanking[0];
  const topCause = stats.causeRanking[0];

  // Chip filter aktif: satu ketukan menghapus filternya. Wilayah diperlakukan sebagai satu
  // hierarki: menghapus tingkat atas ikut membersihkan tingkat di bawahnya.
  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  const clearRegion = { province: '', kabupaten: '', kecamatan: '', desa: '' };
  if (filters.year) {
    chips.push({
      key: 'year',
      label: `Tahun ${filters.year}`,
      onRemove: () => onChange({ ...filters, year: '' }),
    });
  }
  if (filters.month) {
    chips.push({
      key: 'month',
      label: FULL_MONTH_NAMES[filters.month] || filters.month,
      onRemove: () => onChange({ ...filters, month: '' }),
    });
  }
  if (filters.kabupaten || filters.province) {
    chips.push({
      key: 'wilayah',
      label: filters.kabupaten || filters.province,
      onRemove: () => onChange({ ...filters, ...clearRegion }),
    });
  }
  if (filters.kecamatan) {
    chips.push({
      key: 'kecamatan',
      label: `Kec. ${filters.kecamatan}`,
      onRemove: () => onChange({ ...filters, kecamatan: '', desa: '' }),
    });
  }
  if (filters.desa) {
    chips.push({
      key: 'desa',
      label: `Kel/Desa ${filters.desa}`,
      onRemove: () => onChange({ ...filters, desa: '' }),
    });
  }
  if (filters.cause) {
    chips.push({
      key: 'cause',
      label: filters.cause,
      onRemove: () => onChange({ ...filters, cause: '' }),
    });
  }
  if (filters.object) {
    chips.push({
      key: 'object',
      label: filters.object,
      onRemove: () => onChange({ ...filters, object: '' }),
    });
  }
  if (filters.lossMode !== 'all') {
    chips.push({
      key: 'loss',
      label: filters.lossMode === 'with_loss' ? 'Ada taksiran kerugian' : 'Tanpa / nihil kerugian',
      onRemove: () => onChange({ ...filters, lossMode: 'all' }),
    });
  }

  const kpiMore = (
    <span className="kpi-more" aria-hidden="true">
      Lihat rincian ›
    </span>
  );

  const kecScopeLabel =
    filters.kabupaten || filters.province || 'Semua Wilayah';
  const desaScopeLabel = filters.kecamatan
    ? `Kec. ${filters.kecamatan}`
    : filters.kabupaten || filters.province || 'Semua Wilayah';

  return (
    <section className="filter-box" aria-label="Filter dan Statistik">
      <div className="filter-header-row">
        <span className="filter-header-title" role="status">
          Filter · {mappedCount} dari {filteredIncidents.length} terpetakan
        </span>
        <div className="filter-header-actions">
          <button
            type="button"
            className="filter-reset-link"
            disabled={!hasActiveFilter}
            onClick={handleReset}
          >
            ↻ Reset
          </button>
        </div>
      </div>

      {chips.length > 0 && (
        <ul className="filter-chips" aria-label="Filter aktif">
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                className="filter-chip"
                aria-label={`Hapus filter ${chip.label}`}
                onClick={chip.onRemove}
              >
                <span>{chip.label}</span>
                <span aria-hidden="true">✕</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Kartu KPI: angka besar di atas, nama/keterangan kecil di bawah.
          5 kartu interaktif membuka rincian statistik. */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Kejadian</div>
          <div className="kpi-value">{noData ? '-' : filteredIncidents.length}</div>
          <div className="kpi-sub">
            {noData
              ? 'Belum ada data'
              : hasActiveFilter
                ? `dari ${allIncidents.length} kejadian`
                : 'semua data'}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">Taksiran Kerugian</div>
          <div className="kpi-value kpi-value--emerald">{noData ? '-' : stats.kerugian}</div>
          <div className="kpi-sub">
            {noData
              ? 'Belum ada data'
              : stats.lossCount > 0
                ? `dari ${stats.lossCount} kejadian`
                : 'belum ada taksiran'}
          </div>
        </div>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            topKec
              ? `Kecamatan Terbanyak: ${topKec.name}, ${topKec.count} kejadian. Buka rincian`
              : 'Kecamatan Terbanyak: belum ada data'
          }
          onClick={() => setActiveModal('kecamatan')}
          title={`Klik untuk lihat statistik tiap kecamatan (${kecScopeLabel})`}
        >
          <div className="kpi-label">
            Kecamatan Terbanyak <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--red">{topKec ? topKec.count : '-'}</div>
          <div className="kpi-sub">{topKec ? topKec.name : 'Belum ada data'}</div>
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            topDesa
              ? `Kel/Desa Terbanyak: ${topDesa.name}, ${topDesa.count} kejadian. Buka rincian`
              : 'Kel/Desa Terbanyak: belum ada data'
          }
          onClick={() => setActiveModal('desa')}
          title={`Klik untuk lihat statistik tiap kelurahan/desa (${desaScopeLabel})`}
        >
          <div className="kpi-label">
            Kel/Desa Terbanyak <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--emerald">{topDesa ? topDesa.count : '-'}</div>
          <div className="kpi-sub">{topDesa ? topDesa.name : 'Belum ada data'}</div>
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            stats.monthCardCount !== null
              ? `${stats.monthCardLabel}: ${stats.monthCardSub}, ${stats.monthCardCount} kejadian. Buka rincian`
              : `${stats.monthCardLabel}: belum ada data`
          }
          onClick={() => setActiveModal('month')}
          title="Klik untuk lihat rincian bulanan / per tahun"
        >
          <div className="kpi-label">
            {stats.monthCardLabel} <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--blue">
            {stats.monthCardCount !== null ? stats.monthCardCount : '-'}
          </div>
          <div className="kpi-sub">{stats.monthCardSub || 'Belum ada data'}</div>
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            topCause
              ? `Penyebab Terbanyak: ${topCause.name}, ${topCause.count} kejadian. Buka rincian`
              : 'Penyebab Terbanyak: belum ada data'
          }
          onClick={() => setActiveModal('cause')}
          title="Klik untuk lihat statistik dugaan penyebab"
        >
          <div className="kpi-label">
            Penyebab Terbanyak <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--amber">{topCause ? topCause.count : '-'}</div>
          <div className="kpi-sub">{topCause ? topCause.name : 'Belum ada data'}</div>
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            stats.avgMinutes !== null
              ? `Rata-rata ke TKP: ${stats.avgMinutes} menit, dari ${stats.responseCount} kejadian. Buka rincian`
              : 'Rata-rata ke TKP: belum ada catatan waktu'
          }
          onClick={() => setActiveModal('response')}
          title="Klik untuk lihat waktu tercepat & terlama"
        >
          <div className="kpi-label">
            Rata-rata ke TKP <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--blue">
            {stats.avgMinutes !== null ? (
              <>
                {stats.avgMinutes}
                <span className="kpi-unit">mnt</span>
              </>
            ) : (
              '-'
            )}
          </div>
          <div className="kpi-sub">
            {stats.avgMinutes !== null
              ? `dari ${stats.responseCount} kejadian`
              : 'Belum ada catatan waktu'}
          </div>
          {kpiMore}
        </button>
      </div>

      {noData && (
        <p className="kpi-modal-empty" role="status">
          Data kejadian belum tersedia.
        </p>
      )}

      {/* Filter: grid langsung di desktop, bottom sheet di ponsel/tablet */}
      <div
        ref={sheetRef}
        className={`filter-sheet ${sheetOpen ? 'filter-sheet--open' : ''}`}
        role={sheetOpen ? 'dialog' : undefined}
        aria-modal={sheetOpen ? true : undefined}
        aria-labelledby={sheetOpen ? sheetTitleId : undefined}
      >
        <div className="filter-sheet-backdrop" onClick={() => onSheetOpenChange(false)} />
        <div className="filter-sheet-panel">
          <div className="filter-sheet-handle" aria-hidden="true" />
          <div className="filter-sheet-header">
            <h3 id={sheetTitleId} className="filter-sheet-title">
              Filter
            </h3>
            <div className="filter-sheet-actions">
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
                className="detail-close-btn"
                aria-label="Tutup filter"
                onClick={() => onSheetOpenChange(false)}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>
          </div>

          <div className="filter-controls">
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

          <div className="filter-sheet-footer">
            <button
              type="button"
              className="filter-sheet-apply"
              onClick={() => onSheetOpenChange(false)}
            >
              Lihat {filteredIncidents.length} kejadian
            </button>
          </div>
        </div>
      </div>

      {/* Modal / Popover Statistik Detail saat Card KPI diklik */}
      {activeModal && (
        <div className="kpi-modal-backdrop" onClick={() => setActiveModal(null)}>
          <div
            ref={modalRef}
            className="kpi-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby={modalTitleId}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="kpi-modal-header">
              <div>
                <h3 id={modalTitleId} className="kpi-modal-title">
                  {activeModal === 'response' && 'Statistik Waktu Tempuh ke TKP'}
                  {activeModal === 'kecamatan' && 'Statistik Kejadian per Kecamatan'}
                  {activeModal === 'desa' && 'Statistik Kejadian per Kelurahan / Desa'}
                  {activeModal === 'cause' && 'Statistik Dugaan Penyebab'}
                  {activeModal === 'month' &&
                    (filters.month
                      ? `Rincian Bulan ${FULL_MONTH_NAMES[filters.month]}`
                      : 'Distribusi Kejadian Bulanan')}
                </h3>
                {activeModal === 'kecamatan' && (
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                    Cakupan: {kecScopeLabel} ({stats.kecBaseTotal} kejadian)
                  </p>
                )}
                {activeModal === 'desa' && (
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                    Cakupan: {desaScopeLabel} ({stats.desaBaseTotal} kejadian)
                  </p>
                )}
              </div>
              <button
                type="button"
                className="detail-close-btn"
                onClick={() => setActiveModal(null)}
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            {activeModal === 'response' && (
              <div className="kpi-modal-body">
                {stats.responseCount === 0 ? (
                  <p className="kpi-modal-empty">
                    Belum ada catatan waktu berangkat & tiba yang valid pada filter ini.
                  </p>
                ) : (
                  <>
                    <div className="kpi-stat-summary-row">
                      <div className="kpi-mini-box">
                        <span>Rata-rata</span>
                        <strong>{stats.avgResponse}</strong>
                      </div>
                      <div className="kpi-mini-box">
                        <span>Median</span>
                        <strong>{stats.medianResponse}</strong>
                      </div>
                      <div className="kpi-mini-box">
                        <span>Sampel Valid</span>
                        <strong>{stats.responseCount} kejadian</strong>
                      </div>
                    </div>

                    {stats.fastest && (
                      <button
                        type="button"
                        className="kpi-record-card kpi-record-card--fast"
                        onClick={() => {
                          onZoomToIncident(stats.fastest!.item);
                          setActiveModal(null);
                        }}
                      >
                        <div className="kpi-record-head">
                          <span>⚡ TERCEPAT</span>
                          <strong>{stats.fastest.minutes} menit</strong>
                        </div>
                        <div className="kpi-record-obj">{stats.fastest.item.objek}</div>
                        <div className="kpi-record-meta">
                          {stats.fastest.item.tanggalFormatted} • {stats.fastest.item.lokasi}
                        </div>
                      </button>
                    )}

                    {stats.slowest && (
                      <button
                        type="button"
                        className="kpi-record-card kpi-record-card--slow"
                        onClick={() => {
                          onZoomToIncident(stats.slowest!.item);
                          setActiveModal(null);
                        }}
                      >
                        <div className="kpi-record-head">
                          <span>🐢 TERLAMA</span>
                          <strong>{stats.slowest.minutes} menit</strong>
                        </div>
                        <div className="kpi-record-obj">{stats.slowest.item.objek}</div>
                        <div className="kpi-record-meta">
                          {stats.slowest.item.tanggalFormatted} • {stats.slowest.item.lokasi}
                        </div>
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {activeModal === 'kecamatan' && (
              <div className="kpi-modal-body">
                {stats.kecRanking.length === 0 ? (
                  <p className="kpi-modal-empty">Tidak ada data kecamatan.</p>
                ) : (
                  stats.kecRanking.map((row) => {
                    const rawPct = (row.count / Math.max(1, stats.kecBaseTotal)) * 100;
                    const pct = Math.round(rawPct);
                    const pctText = pct < 1 && row.count > 0 ? '<1%' : `${pct}%`;
                    const isSelected =
                      filters.kecamatan.toLowerCase() === row.name.toLowerCase();

                    return (
                      <button
                        key={row.name}
                        type="button"
                        className="kpi-bar-row"
                        style={
                          isSelected
                            ? {
                                borderColor: 'var(--accent-blue)',
                                backgroundColor: 'var(--bg-elevated)',
                              }
                            : undefined
                        }
                        onClick={() => {
                          handleKecamatanChange(isSelected ? '' : row.name);
                          setActiveModal(null);
                        }}
                      >
                        <div className="kpi-bar-top">
                          <strong>
                            {row.name}
                            {isSelected ? ' (Dipilih)' : ''}
                          </strong>
                          <span>
                            {row.count} kejadian ({pctText}) • {formatShortRupiah(row.loss)}
                          </span>
                        </div>
                        <div className="kpi-bar-track">
                          <div
                            className="kpi-bar-fill kpi-bar-fill--red"
                            style={{ width: `${Math.max(pct, row.count > 0 ? 2 : 0)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {activeModal === 'desa' && (
              <div className="kpi-modal-body">
                {stats.desaRanking.length === 0 ? (
                  <p className="kpi-modal-empty">Tidak ada data kelurahan / desa.</p>
                ) : (
                  stats.desaRanking.map((row) => {
                    const rawPct = (row.count / Math.max(1, stats.desaBaseTotal)) * 100;
                    const pct = Math.round(rawPct);
                    const pctText = pct < 1 && row.count > 0 ? '<1%' : `${pct}%`;
                    const isSelected =
                      filters.desa.toLowerCase() === row.name.toLowerCase();

                    return (
                      <button
                        key={`${row.name}-${row.kecamatan}`}
                        type="button"
                        className="kpi-bar-row"
                        style={
                          isSelected
                            ? {
                                borderColor: 'var(--accent-emerald)',
                                backgroundColor: 'var(--bg-elevated)',
                              }
                            : undefined
                        }
                        onClick={() => {
                          handleDesaChange(isSelected ? '' : row.name);
                          setActiveModal(null);
                        }}
                      >
                        <div className="kpi-bar-top">
                          <strong>
                            {row.name}
                            {!filters.kecamatan && row.kecamatan
                              ? ` (Kec. ${row.kecamatan})`
                              : ''}
                            {isSelected ? ' (Dipilih)' : ''}
                          </strong>
                          <span>
                            {row.count} kejadian ({pctText}) • {formatShortRupiah(row.loss)}
                          </span>
                        </div>
                        <div className="kpi-bar-track">
                          <div
                            className="kpi-bar-fill"
                            style={{
                              width: `${Math.max(pct, row.count > 0 ? 2 : 0)}%`,
                              backgroundColor: 'var(--accent-emerald)',
                            }}
                          />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {activeModal === 'cause' && (
              <div className="kpi-modal-body">
                {stats.causeRanking.length === 0 ? (
                  <p className="kpi-modal-empty">Tidak ada data penyebab.</p>
                ) : (
                  stats.causeRanking.map((row) => {
                    const pct = Math.round(
                      (row.count / Math.max(1, filteredIncidents.length)) * 100
                    );
                    return (
                      <button
                        key={row.name}
                        type="button"
                        className="kpi-bar-row"
                        onClick={() => {
                          onChange({ ...filters, cause: row.name });
                          setActiveModal(null);
                        }}
                      >
                        <div className="kpi-bar-top">
                          <strong>{row.name}</strong>
                          <span>
                            {row.count} kejadian ({pct}%) • {formatShortRupiah(row.loss)}
                          </span>
                        </div>
                        <div className="kpi-bar-track">
                          <div
                            className="kpi-bar-fill kpi-bar-fill--amber"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}

            {activeModal === 'month' && (
              <div className="kpi-modal-body">
                {filters.month ? (
                  stats.yearRanking.map((yr) => {
                    const pct = Math.round(
                      (yr.count / Math.max(1, filteredIncidents.length)) * 100
                    );
                    return (
                      <button
                        key={yr.year}
                        type="button"
                        className="kpi-bar-row"
                        onClick={() => {
                          onChange({ ...filters, year: yr.year });
                          setActiveModal(null);
                        }}
                      >
                        <div className="kpi-bar-top">
                          <strong>
                            {FULL_MONTH_NAMES[filters.month]} {yr.year}
                          </strong>
                          <span>
                            {yr.count} kejadian ({pct}%) • {formatShortRupiah(yr.loss)}
                          </span>
                        </div>
                        <div className="kpi-bar-track">
                          <div
                            className="kpi-bar-fill kpi-bar-fill--blue"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })
                ) : stats.monthRanking.length === 0 ? (
                  <p className="kpi-modal-empty">Tidak ada data bulanan.</p>
                ) : (
                  stats.monthRanking.map((m) => {
                    const pct = Math.round(
                      (m.count / Math.max(1, filteredIncidents.length)) * 100
                    );
                    return (
                      <button
                        key={m.label}
                        type="button"
                        className="kpi-bar-row"
                        onClick={() => {
                          onChange({ ...filters, year: m.year, month: m.month });
                          setActiveModal(null);
                        }}
                      >
                        <div className="kpi-bar-top">
                          <strong>{m.label}</strong>
                          <span>
                            {m.count} kejadian ({pct}%) • {formatShortRupiah(m.loss)}
                          </span>
                        </div>
                        <div className="kpi-bar-track">
                          <div
                            className="kpi-bar-fill kpi-bar-fill--blue"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}