'use client';

import React, { useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import {
  causeFootnote,
  formatCasualtyLine,
  incidentsWithCasualties,
  medianOf,
  splitCauses,
  summarizeCasualties,
} from '@/lib/incidentStats';
import type { IncidentRankings } from '@/lib/useIncidentRankings';
import type { AppLang } from '@/lib/i18n';

interface IncidentFiltersProps {
  allIncidents: IncidentItem[];
  filteredIncidents: IncidentItem[];
  filters: IncidentFilterState;
  /** Peringkat kecamatan/desa/penyebab dari useIncidentRankings (satu sumber dengan Top 3 mobile). */
  rankings: IncidentRankings;
  lang?: AppLang;
  onChange: (next: IncidentFilterState) => void;
  /** Bottom sheet filter (ponsel/tablet). Di desktop kontrol filter tampil langsung di sidebar. */
  sheetOpen: boolean;
  onSheetOpenChange: (open: boolean) => void;
  onZoomToIncident: (item: IncidentItem) => void;
}

type ActiveKpiModal = 'response' | 'kecamatan' | 'desa' | 'cause' | 'month' | 'korban' | null;

export default function IncidentFilters({
  allIncidents,
  filteredIncidents,
  filters,
  rankings,
  lang = 'id',
  onChange,
  sheetOpen,
  onSheetOpenChange,
  onZoomToIncident,
}: IncidentFiltersProps) {
  const isEn = lang === 'en';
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
    let lossNihil = 0;
    let lossUnknown = 0;
    let lossReview = 0;
    let kotaCount = 0;
    let otherKabCount = 0;
    let spmOkCount = 0;

    // Peringkat kecamatan/desa/penyebab berasal dari `rankings` (useIncidentRankings).
    // Statistik lain mengikuti data terfilter aktif
    filteredIncidents.forEach((item) => {
      if (item.kabupaten && item.kabupaten.toLowerCase().includes('kota cirebon')) {
        kotaCount++;
      } else if (item.kabupaten) {
        otherKabCount++;
      }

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
        if (item.waktuKeTkpMenit <= 15) spmOkCount++;
      }

      totalLoss += item.kerugianNominal;
      if (item.hasKerugian) lossCount++;
      if (item.kerugianStatus === 'nihil') lossNihil++;
      if (item.kerugianStatus === 'unknown') lossUnknown++;
      if (item.kerugianStatus === 'review') lossReview++;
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
    // Median = angka utama waktu ke TKP (tidak terseret kejadian ekstrem); rata-rata tetap ditampilkan sebagai pembanding.
    const medianMinutes = medianOf(responseItems.map((r) => r.minutes));
    if (responseItems.length > 0) {
      const sum = responseItems.reduce((acc, r) => acc + r.minutes, 0);
      avgMinutes = Math.round(sum / responseItems.length);
      avgResponse = `${avgMinutes} ${isEn ? 'min' : 'mnt'}`;
      medianResponse = `${medianMinutes} ${isEn ? 'min' : 'mnt'}`;
    }

    const spmCompliantPct =
      responseItems.length > 0
        ? Math.round((spmOkCount / responseItems.length) * 100)
        : null;

    let monthCardLabel = isEn ? 'Peak Month' : 'Bulan Puncak';
    let monthCardCount: number | null = null;
    let monthCardSub = '';
    if (filters.month && FULL_MONTH_NAMES[filters.month]) {
      monthCardLabel = isEn ? 'Selected Month' : 'Bulan Terpilih';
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
      lossNihil,
      lossUnknown,
      lossReview,
      kotaCount,
      otherKabCount,
      spmOkCount,
      spmCompliantPct,
      avgResponse,
      avgMinutes,
      medianMinutes,
      medianResponse,
      casualty: summarizeCasualties(filteredIncidents),
      casualtyList: incidentsWithCasualties(filteredIncidents),
      causeSplit: splitCauses(rankings.causeRanking, filteredIncidents.length),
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
    isEn,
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
  // Penyebab terbanyak = yang benar-benar diketahui; "Belum Diketahui"/"Lainnya" dilaporkan sebagai persentase terpisah.
  const topCause = stats.causeSplit.known[0];
  const causeUnknownNote =
    stats.causeSplit.unknownCount > 0
      ? isEn
        ? `${stats.causeSplit.unknownPct}% unknown`
        : `${stats.causeSplit.unknownPct}% belum diketahui`
      : '';

  // Chip filter aktif: satu ketukan menghapus filternya. Wilayah diperlakukan sebagai satu
  // hierarki: menghapus tingkat atas ikut membersihkan tingkat di bawahnya.
  const chips: { key: string; label: string; onRemove: () => void }[] = [];
  const clearRegion = { province: '', kabupaten: '', kecamatan: '', desa: '' };
  if (filters.year) {
    chips.push({
      key: 'year',
      label: isEn ? `Year ${filters.year}` : `Tahun ${filters.year}`,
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
      label:
        filters.lossMode === 'with_loss'
          ? isEn
            ? 'With estimated loss'
            : 'Ada taksiran kerugian'
          : isEn
            ? 'No / zero loss'
            : 'Tanpa / nihil kerugian',
      onRemove: () => onChange({ ...filters, lossMode: 'all' }),
    });
  }

  const kpiMore = (
    <span className="kpi-more" aria-hidden="true">
      {isEn ? 'View details ›' : 'Lihat rincian ›'}
    </span>
  );

  const kecScopeLabel =
    filters.kabupaten || filters.province || (isEn ? 'All Areas' : 'Semua Wilayah');
  const desaScopeLabel = filters.kecamatan
    ? `Kec. ${filters.kecamatan}`
    : filters.kabupaten || filters.province || (isEn ? 'All Areas' : 'Semua Wilayah');

  return (
    <section className="filter-box" aria-label={isEn ? 'Filters and Statistics' : 'Filter dan Statistik'}>
      <div className="filter-header-row">
        <span className="filter-header-title" role="status">
          {isEn
            ? `Filter · ${mappedCount} of ${filteredIncidents.length} mapped`
            : `Filter · ${mappedCount} dari ${filteredIncidents.length} terpetakan`}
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
        <ul className="filter-chips" aria-label={isEn ? 'Active filters' : 'Filter aktif'}>
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                type="button"
                className="filter-chip"
                aria-label={isEn ? `Remove filter ${chip.label}` : `Hapus filter ${chip.label}`}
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
          <div className="kpi-label">{isEn ? 'Total Incidents' : 'Total Kejadian'}</div>
          <div className="kpi-value">{noData ? '-' : filteredIncidents.length}</div>
          <div className="kpi-sub">
            {noData
              ? isEn
                ? 'No data yet'
                : 'Belum ada data'
              : hasActiveFilter
                ? isEn
                  ? `of ${allIncidents.length} incidents`
                  : `dari ${allIncidents.length} kejadian`
                : isEn
                  ? 'all data'
                  : 'semua data'}
          </div>
          {!noData && (stats.kotaCount > 0 || stats.otherKabCount > 0) && (
            <div className="kpi-sub">
              {isEn
                ? `${stats.kotaCount} City · ${stats.otherKabCount} BKO`
                : `${stats.kotaCount} Kota · ${stats.otherKabCount} Kab/BKO`}
            </div>
          )}
        </div>

        <div className="kpi-card">
          <div className="kpi-label">{isEn ? 'Estimated Loss' : 'Taksiran Kerugian'}</div>
          <div className="kpi-value kpi-value--emerald">{noData ? '-' : stats.kerugian}</div>
          {noData ? (
            <div className="kpi-sub">{isEn ? 'No data yet' : 'Belum ada data'}</div>
          ) : (
            <>
              {filteredIncidents.length > 0 && (
                <div
                  className="loss-meter"
                  aria-label={isEn ? 'Loss recording completeness' : 'Kelengkapan pencatatan kerugian'}
                >
                  <span
                    className="loss-meter-seg--ok"
                    style={{ width: `${(stats.lossCount / filteredIncidents.length) * 100}%` }}
                  />
                  <span
                    className="loss-meter-seg--nihil"
                    style={{ width: `${(stats.lossNihil / filteredIncidents.length) * 100}%` }}
                  />
                  <span
                    className="loss-meter-seg--review"
                    style={{ width: `${(stats.lossReview / filteredIncidents.length) * 100}%` }}
                  />
                </div>
              )}
              <div className="loss-pills">
                <span className="loss-pill loss-pill--ok">
                  {stats.lossCount} {isEn ? 'filled' : 'terisi'}
                </span>
                {stats.lossNihil > 0 && (
                  <span className="loss-pill loss-pill--nihil">
                    {stats.lossNihil} {isEn ? 'zero' : 'nihil'}
                  </span>
                )}
                {stats.lossUnknown > 0 && (
                  <span className="loss-pill loss-pill--unknown">
                    {stats.lossUnknown} {isEn ? 'empty' : 'kosong'}
                  </span>
                )}
                {stats.lossReview > 0 && (
                  <span className="loss-pill loss-pill--review">
                    {stats.lossReview} {isEn ? 'check' : 'cek'}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            noData
              ? isEn
                ? 'Casualties: no data yet'
                : 'Korban: belum ada data'
              : isEn
                ? `Casualties: ${stats.casualty.meninggal} fatalities, ${stats.casualty.luka} injured, ${stats.casualty.selamat} survived. Open details`
                : `Korban: ${stats.casualty.meninggal} meninggal, ${stats.casualty.luka} luka, ${stats.casualty.selamat} selamat. Buka rincian`
          }
          onClick={() => setActiveModal('korban')}
          title={isEn ? 'Click to view casualty details' : 'Klik untuk lihat rincian korban jiwa & luka'}
        >
          <div className="kpi-label">
            {isEn ? 'Fatalities' : 'Korban Meninggal'} <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className={`kpi-value ${stats.casualty.meninggal > 0 ? 'kpi-value--red' : ''}`}>
            {noData ? '-' : stats.casualty.meninggal}
          </div>
          <div className="kpi-sub">
            {noData
              ? isEn
                ? 'No data yet'
                : 'Belum ada data'
              : isEn
                ? `${stats.casualty.luka} injured · ${stats.casualty.selamat} survived`
                : `${stats.casualty.luka} luka · ${stats.casualty.selamat} selamat`}
          </div>
          {!noData && stats.casualty.unrecorded > 0 && (
            <div className="kpi-sub kpi-sub--muted">
              {isEn ? `${stats.casualty.unrecorded} unrecorded` : `${stats.casualty.unrecorded} belum tercatat`}
            </div>
          )}
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            topKec
              ? isEn
                ? `Top District: ${topKec.name}, ${topKec.count} incidents. Open details`
                : `Kecamatan Terbanyak: ${topKec.name}, ${topKec.count} kejadian. Buka rincian`
              : isEn
                ? 'Top District: no data yet'
                : 'Kecamatan Terbanyak: belum ada data'
          }
          onClick={() => setActiveModal('kecamatan')}
          title={isEn ? `Click to view stats per district (${kecScopeLabel})` : `Klik untuk lihat statistik tiap kecamatan (${kecScopeLabel})`}
        >
          <div className="kpi-label">
            {isEn ? 'Top District' : 'Kecamatan Terbanyak'} <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--red">{topKec ? topKec.count : '-'}</div>
          <div className="kpi-sub">{topKec ? topKec.name : isEn ? 'No data yet' : 'Belum ada data'}</div>
          {(filters.kecamatan || filters.desa) && (
            <div className="kpi-sub kpi-sub--muted">
              {isEn ? `Scope: ${kecScopeLabel}` : `Lingkup: ${kecScopeLabel}`}
            </div>
          )}
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            topDesa
              ? isEn
                ? `Top Village: ${topDesa.name}, ${topDesa.count} incidents. Open details`
                : `Kel/Desa Terbanyak: ${topDesa.name}, ${topDesa.count} kejadian. Buka rincian`
              : isEn
                ? 'Top Village: no data yet'
                : 'Kel/Desa Terbanyak: belum ada data'
          }
          onClick={() => setActiveModal('desa')}
          title={isEn ? `Click to view stats per village (${desaScopeLabel})` : `Klik untuk lihat statistik tiap kelurahan/desa (${desaScopeLabel})`}
        >
          <div className="kpi-label">
            {isEn ? 'Top Village' : 'Kel/Desa Terbanyak'} <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--emerald">{topDesa ? topDesa.count : '-'}</div>
          <div className="kpi-sub">{topDesa ? topDesa.name : isEn ? 'No data yet' : 'Belum ada data'}</div>
          {filters.desa && (
            <div className="kpi-sub kpi-sub--muted">
              {isEn ? `Scope: ${desaScopeLabel}` : `Lingkup: ${desaScopeLabel}`}
            </div>
          )}
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            stats.monthCardCount !== null
              ? isEn
                ? `${stats.monthCardLabel}: ${stats.monthCardSub}, ${stats.monthCardCount} incidents. Open details`
                : `${stats.monthCardLabel}: ${stats.monthCardSub}, ${stats.monthCardCount} kejadian. Buka rincian`
              : isEn
                ? `${stats.monthCardLabel}: no data yet`
                : `${stats.monthCardLabel}: belum ada data`
          }
          onClick={() => setActiveModal('month')}
          title={isEn ? 'Click to view monthly / yearly breakdown' : 'Klik untuk lihat rincian bulanan / per tahun'}
        >
          <div className="kpi-label">
            {stats.monthCardLabel} <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--blue">
            {stats.monthCardCount !== null ? stats.monthCardCount : '-'}
          </div>
          <div className="kpi-sub">{stats.monthCardSub || (isEn ? 'No data yet' : 'Belum ada data')}</div>
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            topCause
              ? isEn
                ? `Top known cause: ${topCause.name}, ${topCause.count} incidents${causeUnknownNote ? `; ${causeUnknownNote}` : ''}. Open details`
                : `Penyebab terbanyak yang diketahui: ${topCause.name}, ${topCause.count} kejadian${causeUnknownNote ? `; ${causeUnknownNote}` : ''}. Buka rincian`
              : isEn
                ? 'Top cause: no known causes yet'
                : 'Penyebab terbanyak: belum ada penyebab yang diketahui'
          }
          onClick={() => setActiveModal('cause')}
          title={isEn ? 'Click to view suspected cause stats' : 'Klik untuk lihat statistik dugaan penyebab'}
        >
          <div className="kpi-label">
            {isEn ? 'Top Cause' : 'Penyebab Terbanyak'} <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--amber">{topCause ? topCause.count : '-'}</div>
          <div className="kpi-sub">
            {topCause
              ? topCause.name
              : stats.causeSplit.unknownCount > 0
                ? isEn
                  ? 'All unknown'
                  : 'Semua belum diketahui'
                : isEn
                  ? 'No data yet'
                  : 'Belum ada data'}
          </div>
          {causeUnknownNote && <div className="kpi-sub kpi-sub--muted">{causeUnknownNote}</div>}
          {kpiMore}
        </button>

        <button
          type="button"
          className="kpi-card kpi-card--interactive"
          aria-haspopup="dialog"
          aria-label={
            stats.medianMinutes !== null
              ? isEn
                ? `Median response time: ${stats.medianMinutes} minutes; avg ${stats.avgMinutes} minutes, from ${stats.responseCount} incidents. Open details`
                : `Median waktu ke TKP: ${stats.medianMinutes} menit; rata-rata ${stats.avgMinutes} menit, dari ${stats.responseCount} kejadian. Buka rincian`
              : isEn
                ? 'Response time: no time records yet'
                : 'Waktu ke TKP: belum ada catatan waktu'
          }
          onClick={() => setActiveModal('response')}
          title={isEn ? 'Click to view fastest & slowest response times' : 'Klik untuk lihat waktu tercepat & terlama'}
        >
          <div className="kpi-label">
            {isEn ? 'Median Response' : 'Median ke TKP'} <span className="kpi-hint" aria-hidden="true">›</span>
          </div>
          <div className="kpi-value kpi-value--blue">
            {stats.medianMinutes !== null ? (
              <>
                {stats.medianMinutes}
                <span className="kpi-unit">{isEn ? 'min' : 'mnt'}</span>
              </>
            ) : (
              '-'
            )}
          </div>
          <div className="kpi-sub">
            {stats.medianMinutes !== null
              ? isEn
                ? `avg ${stats.avgMinutes} min · ${stats.responseCount} incidents`
                : `rata-rata ${stats.avgMinutes} mnt · ${stats.responseCount} kejadian`
              : isEn
                ? 'No time records yet'
                : 'Belum ada catatan waktu'}
          </div>
          {stats.spmCompliantPct !== null && (
            <span
              className={`spm-badge ${stats.spmCompliantPct >= 80 ? '' : 'spm-badge--warn'}`}
            >
              {isEn
                ? `SPM ≤15m: ${stats.spmCompliantPct}%`
                : `SPM ≤15 mnt: ${stats.spmCompliantPct}%`}
            </span>
          )}
          {kpiMore}
        </button>
      </div>

      {noData && (
        <p className="kpi-modal-empty" role="status">
          {isEn ? 'No incident data available yet.' : 'Data kejadian belum tersedia.'}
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
                aria-label={isEn ? 'Close filters' : 'Tutup filter'}
                onClick={() => onSheetOpenChange(false)}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>
          </div>

          <div className="filter-controls">
            <div className="filter-group filter-span-2">
              <div className="filter-group-title">{isEn ? 'Time' : 'Waktu'}</div>
              <div className="filter-group-grid">
                <label className="filter-field">
                  <span className="filter-field-label">{isEn ? 'Year' : 'Tahun'}</span>
                  <select
                    className="filter-select"
                    aria-label={isEn ? 'Filter Year' : 'Filter Tahun'}
                    value={filters.year}
                    onChange={(e) => onChange({ ...filters, year: e.target.value })}
                  >
                    <option value="">{isEn ? 'All' : 'Semua'}</option>
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="filter-field">
                  <span className="filter-field-label">{isEn ? 'Month' : 'Bulan'}</span>
                  <select
                    className="filter-select"
                    aria-label={isEn ? 'Filter Month' : 'Filter Bulan'}
                    value={filters.month}
                    onChange={(e) => onChange({ ...filters, month: e.target.value })}
                  >
                    <option value="">{isEn ? 'All' : 'Semua'}</option>
                    {ORDERED_MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="filter-group filter-span-2">
              <div className="filter-group-title">{isEn ? 'Area' : 'Wilayah'}</div>
              <div className="filter-group-grid">
                {(provinceOptions.length > 1 || filters.province) && (
                  <label className="filter-field">
                    <span className="filter-field-label">{isEn ? 'Province' : 'Provinsi'}</span>
                    <select
                      className="filter-select"
                      aria-label={isEn ? 'Filter Province' : 'Filter Provinsi'}
                      value={filters.province}
                      onChange={(e) => handleProvinceChange(e.target.value)}
                    >
                      <option value="">{isEn ? 'All' : 'Semua'}</option>
                      {provinceOptions.map((prov) => (
                        <option key={prov} value={prov}>
                          {prov}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label
                  className={`filter-field ${
                    provinceOptions.length > 1 || filters.province ? '' : 'filter-span-2'
                  }`}
                >
                  <span className="filter-field-label">{isEn ? 'City / Regency' : 'Kota / Kab'}</span>
                  <select
                    className="filter-select"
                    aria-label={isEn ? 'Filter City or Regency' : 'Filter Kota atau Kabupaten'}
                    value={filters.kabupaten}
                    onChange={(e) => handleKabupatenChange(e.target.value)}
                  >
                    <option value="">{isEn ? 'All Cities / Regencies' : 'Semua Kota / Kab'}</option>
                    {kabupatenOptions.map((kab) => (
                      <option key={kab} value={kab}>
                        {kab}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="filter-field">
                  <span className="filter-field-label">{isEn ? 'District' : 'Kecamatan'}</span>
                  <select
                    className="filter-select"
                    aria-label={isEn ? 'Filter District' : 'Filter Kecamatan'}
                    value={filters.kecamatan}
                    onChange={(e) => handleKecamatanChange(e.target.value)}
                  >
                    <option value="">{isEn ? 'All' : 'Semua'}</option>
                    {kecamatanOptions.map((kec) => (
                      <option key={kec} value={kec}>
                        {kec}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="filter-field">
                  <span className="filter-field-label">{isEn ? 'Village' : 'Kel / Desa'}</span>
                  <select
                    className="filter-select"
                    aria-label={isEn ? 'Filter Village' : 'Filter Kelurahan atau Desa'}
                    value={filters.desa}
                    onChange={(e) => handleDesaChange(e.target.value)}
                  >
                    <option value="">{isEn ? 'All' : 'Semua'}</option>
                    {desaOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {(() => {
              const advancedActiveCount = [
                filters.cause,
                filters.object,
                filters.lossMode !== 'all' ? 'active' : '',
              ].filter(Boolean).length;

              return (
                <details
                  className="filter-advanced filter-span-2"
                  open={advancedActiveCount > 0 || undefined}
                >
                  <summary className="filter-advanced-summary">
                    <span>{isEn ? 'Incident Filters' : 'Filter Lanjutan'}</span>
                    {advancedActiveCount > 0 && (
                      <span className="filter-advanced-badge">{advancedActiveCount}</span>
                    )}
                  </summary>
                  <div className="filter-group-grid">
                    <label className="filter-field">
                      <span className="filter-field-label">{isEn ? 'Cause' : 'Dugaan'}</span>
                      <select
                        className="filter-select"
                        aria-label={isEn ? 'Filter Suspected Cause' : 'Filter Dugaan Penyebab'}
                        value={filters.cause}
                        onChange={(e) => onChange({ ...filters, cause: e.target.value })}
                      >
                        <option value="">{isEn ? 'All' : 'Semua'}</option>
                        {CAUSE_OPTIONS.map((cause) => (
                          <option key={cause} value={cause}>
                            {cause}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="filter-field">
                      <span className="filter-field-label">{isEn ? 'Object' : 'Objek'}</span>
                      <select
                        className="filter-select"
                        aria-label={isEn ? 'Filter Burned Object' : 'Filter Objek Terbakar'}
                        value={filters.object}
                        onChange={(e) => onChange({ ...filters, object: e.target.value })}
                      >
                        <option value="">{isEn ? 'All' : 'Semua'}</option>
                        {OBJECT_OPTIONS.map((obj) => (
                          <option key={obj} value={obj}>
                            {obj}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="filter-field filter-span-2">
                      <span className="filter-field-label">{isEn ? 'Estimated Loss' : 'Kerugian'}</span>
                      <select
                        className="filter-select"
                        aria-label={isEn ? 'Filter Loss' : 'Filter Kerugian'}
                        value={filters.lossMode}
                        onChange={(e) =>
                          onChange({
                            ...filters,
                            lossMode: e.target.value as IncidentFilterState['lossMode'],
                          })
                        }
                      >
                        <option value="all">{isEn ? 'All Losses' : 'Semua Kerugian'}</option>
                        <option value="with_loss">
                          {isEn ? 'With Estimated Loss' : 'Ada Taksiran Kerugian'}
                        </option>
                        <option value="no_loss">
                          {isEn ? 'No / Zero Loss' : 'Tanpa / Nihil Kerugian'}
                        </option>
                      </select>
                    </label>
                  </div>
                </details>
              );
            })()}
          </div>

          <div className="filter-sheet-footer">
            <button
              type="button"
              className="filter-sheet-apply"
              onClick={() => onSheetOpenChange(false)}
            >
              {isEn
                ? `View ${filteredIncidents.length} incidents`
                : `Lihat ${filteredIncidents.length} kejadian`}
            </button>
          </div>
        </div>
      </div>

      {/* Modal / Popover Statistik Detail saat Card KPI diklik */}
      {activeModal &&
        typeof document !== 'undefined' &&
        createPortal(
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
                  {activeModal === 'response' &&
                    (isEn ? 'Response Time Statistics' : 'Statistik Waktu Tempuh ke TKP')}
                  {activeModal === 'kecamatan' &&
                    (isEn ? 'Incidents per District' : 'Statistik Kejadian per Kecamatan')}
                  {activeModal === 'desa' &&
                    (isEn ? 'Incidents per Village' : 'Statistik Kejadian per Kelurahan / Desa')}
                  {activeModal === 'cause' &&
                    (isEn ? 'Suspected Cause Statistics' : 'Statistik Dugaan Penyebab')}
                  {activeModal === 'korban' && (isEn ? 'Casualties & Injuries' : 'Korban Jiwa & Luka')}
                  {activeModal === 'month' &&
                    (filters.month
                      ? isEn
                        ? `${FULL_MONTH_NAMES[filters.month]} Breakdown`
                        : `Rincian Bulan ${FULL_MONTH_NAMES[filters.month]}`
                      : isEn
                        ? 'Monthly Incident Distribution'
                        : 'Distribusi Kejadian Bulanan')}
                </h3>
                {activeModal === 'kecamatan' && (
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                    {isEn
                      ? `Scope: ${kecScopeLabel} (${stats.kecBaseTotal} incidents)`
                      : `Cakupan: ${kecScopeLabel} (${stats.kecBaseTotal} kejadian)`}
                  </p>
                )}
                {activeModal === 'desa' && (
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                    {isEn
                      ? `Scope: ${desaScopeLabel} (${stats.desaBaseTotal} incidents)`
                      : `Cakupan: ${desaScopeLabel} (${stats.desaBaseTotal} kejadian)`}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="detail-close-btn"
                onClick={() => setActiveModal(null)}
                aria-label={isEn ? 'Close' : 'Tutup'}
              >
                ✕
              </button>
            </div>

            {activeModal === 'response' && (
              <div className="kpi-modal-body">
                {stats.responseCount === 0 ? (
                  <p className="kpi-modal-empty">
                    {isEn
                      ? 'No valid departure and arrival time records for this filter.'
                      : 'Belum ada catatan waktu berangkat & tiba yang valid pada filter ini.'}
                  </p>
                ) : (
                  <>
                    <div className="kpi-stat-summary-row">
                      <div className="kpi-mini-box kpi-mini-box--primary">
                        <span>Median</span>
                        <strong>{stats.medianResponse}</strong>
                      </div>
                      <div className="kpi-mini-box">
                        <span>{isEn ? 'Average' : 'Rata-rata'}</span>
                        <strong>{stats.avgResponse}</strong>
                      </div>
                      <div className="kpi-mini-box">
                        <span>{isEn ? 'Valid Sample' : 'Sampel Valid'}</span>
                        <strong>
                          {stats.responseCount} {isEn ? 'incidents' : 'kejadian'}
                        </strong>
                      </div>
                    </div>

                    <p className="kpi-modal-note">
                      {isEn
                        ? 'Median is used as the primary metric so outliers do not skew the result.'
                        : 'Median jadi angka utama karena tidak terseret satu-dua kejadian yang sangat lama.'}
                    </p>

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
                          <span>{isEn ? '⚡ FASTEST' : '⚡ TERCEPAT'}</span>
                          <strong>
                            {stats.fastest.minutes} {isEn ? 'min' : 'menit'}
                          </strong>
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
                          <span>{isEn ? '🐢 SLOWEST' : '🐢 TERLAMA'}</span>
                          <strong>
                            {stats.slowest.minutes} {isEn ? 'min' : 'menit'}
                          </strong>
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
                  <p className="kpi-modal-empty">
                    {isEn ? 'No district data.' : 'Tidak ada data kecamatan.'}
                  </p>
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
                            {isSelected ? (isEn ? ' (Selected)' : ' (Dipilih)') : ''}
                          </strong>
                          <span>
                            {row.count} {isEn ? 'incidents' : 'kejadian'} ({pctText}) • {formatShortRupiah(row.loss)}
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
                  <p className="kpi-modal-empty">
                    {isEn ? 'No village data.' : 'Tidak ada data kelurahan / desa.'}
                  </p>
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
                            {isSelected ? (isEn ? ' (Selected)' : ' (Dipilih)') : ''}
                          </strong>
                          <span>
                            {row.count} {isEn ? 'incidents' : 'kejadian'} ({pctText}) • {formatShortRupiah(row.loss)}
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
                {stats.causeRanking.length > 0 && causeFootnote(stats.causeSplit) && (
                  <p className="kpi-modal-note">
                    {isEn
                      ? `${causeFootnote(stats.causeSplit)} of ${filteredIncidents.length} incidents. The top cause card only counts known causes.`
                      : `${causeFootnote(stats.causeSplit)} dari ${filteredIncidents.length} kejadian. Penyebab terbanyak di kartu hanya menghitung yang sudah diketahui.`}
                  </p>
                )}
                {stats.causeRanking.length === 0 ? (
                  <p className="kpi-modal-empty">
                    {isEn ? 'No cause data.' : 'Tidak ada data penyebab.'}
                  </p>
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
                            {row.count} {isEn ? 'incidents' : 'kejadian'} ({pct}%) • {formatShortRupiah(row.loss)}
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

            {activeModal === 'korban' && (
              <div className="kpi-modal-body">
                {stats.casualty.recorded === 0 ? (
                  <p className="kpi-modal-empty">
                    {isEn
                      ? 'No casualty records for this filter.'
                      : 'Belum ada catatan korban pada filter ini.'}
                  </p>
                ) : (
                  <>
                    <div className="kpi-stat-summary-row kpi-stat-summary-row--4">
                      <div className="kpi-mini-box kpi-mini-box--danger">
                        <span>{isEn ? 'Fatalities' : 'Meninggal'}</span>
                        <strong>{stats.casualty.meninggal}</strong>
                      </div>
                      <div className="kpi-mini-box">
                        <span>{isEn ? 'Burns' : 'Luka bakar'}</span>
                        <strong>{stats.casualty.lukaBakar}</strong>
                      </div>
                      <div className="kpi-mini-box">
                        <span>{isEn ? 'Other injuries' : 'Luka lain'}</span>
                        <strong>{stats.casualty.lukaLain}</strong>
                      </div>
                      <div className="kpi-mini-box">
                        <span>{isEn ? 'Survived' : 'Selamat'}</span>
                        <strong>{stats.casualty.selamat}</strong>
                      </div>
                    </div>

                    <p className="kpi-modal-note">
                      {isEn
                        ? `Recorded in ${stats.casualty.recorded} of ${stats.casualty.total} incidents`
                        : `Tercatat pada ${stats.casualty.recorded} dari ${stats.casualty.total} kejadian`}
                      {stats.casualty.unrecorded > 0 &&
                        (isEn
                          ? ` · ${stats.casualty.unrecorded} unrecorded`
                          : ` · ${stats.casualty.unrecorded} belum dicatat`)}
                      {stats.casualty.ambiguous > 0 &&
                        (isEn
                          ? ` · ${stats.casualty.ambiguous} entries need review`
                          : ` · ${stats.casualty.ambiguous} isian perlu dicek`)}
                      .
                    </p>

                    {stats.casualtyList.length === 0 ? (
                      <p className="kpi-modal-empty">
                        {isEn
                          ? 'No incidents with fatalities or injuries.'
                          : 'Tidak ada kejadian dengan korban meninggal atau luka.'}
                      </p>
                    ) : (
                      stats.casualtyList.slice(0, 20).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="kpi-record-card"
                          onClick={() => {
                            onZoomToIncident(item);
                            setActiveModal(null);
                          }}
                        >
                          <div className="kpi-record-head">
                            <span>{item.tanggalFormatted}</span>
                            <strong>{formatCasualtyLine(item)}</strong>
                          </div>
                          <div className="kpi-record-obj">{item.objek}</div>
                          <div className="kpi-record-meta">{item.lokasi}</div>
                        </button>
                      ))
                    )}
                    {stats.casualtyList.length > 20 && (
                      <p className="kpi-modal-note">
                        {isEn
                          ? `and ${stats.casualtyList.length - 20} more incidents…`
                          : `dan ${stats.casualtyList.length - 20} kejadian lainnya…`}
                      </p>
                    )}
                  </>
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
                            {yr.count} {isEn ? 'incidents' : 'kejadian'} ({pct}%) • {formatShortRupiah(yr.loss)}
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
                  <p className="kpi-modal-empty">
                    {isEn ? 'No monthly data.' : 'Tidak ada data bulanan.'}
                  </p>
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
                            {m.count} {isEn ? 'incidents' : 'kejadian'} ({pct}%) • {formatShortRupiah(m.loss)}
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
        </div>,
          document.body
        )}
    </section>
  );
}