import { useMemo } from 'react';
import { filterIncidents } from './incidentUtils';
import type { IncidentFilterState, IncidentItem } from './types';

export interface RankingRow {
  name: string;
  count: number;
  loss: number;
}

export interface DesaRankingRow extends RankingRow {
  kecamatan: string;
}

export interface IncidentRankings {
  kecRanking: RankingRow[];
  kecBaseTotal: number;
  desaRanking: DesaRankingRow[];
  desaBaseTotal: number;
  causeRanking: RankingRow[];
}

/** Urutan tunggal untuk semua peringkat: jumlah terbanyak, lalu nama (A–Z) saat seri. */
const byCountThenName = (a: RankingRow, b: RankingRow) =>
  b.count - a.count || a.name.localeCompare(b.name);

/**
 * Sumber tunggal peringkat kecamatan, kel/desa, dan penyebab.
 * Dipakai bersama oleh kartu KPI (IncidentFilters) dan ringkasan Top 3 di mobile
 * (DashboardClient), sehingga keduanya tidak pernah berbeda saat nilainya seri.
 *
 * - Kecamatan: ikut semua filter KECUALI kecamatan & desa (pembanding wilayah induk)
 * - Kel/Desa: ikut semua filter KECUALI desa
 * - Penyebab: mengikuti data terfilter aktif
 */
export function useIncidentRankings(
  allIncidents: IncidentItem[],
  filteredIncidents: IncidentItem[],
  filters: IncidentFilterState
): IncidentRankings {
  return useMemo(() => {
    const kecScope = filterIncidents(allIncidents, { ...filters, kecamatan: '', desa: '' });
    const desaScope = filterIncidents(allIncidents, { ...filters, desa: '' });

    const kecMap = new Map<string, RankingRow>();
    kecScope.forEach((item) => {
      if (!item.kecamatan) return;
      const row = kecMap.get(item.kecamatan) ?? { name: item.kecamatan, count: 0, loss: 0 };
      row.count++;
      row.loss += item.kerugianNominal;
      kecMap.set(item.kecamatan, row);
    });

    const desaMap = new Map<string, DesaRankingRow>();
    desaScope.forEach((item) => {
      if (!item.desa) return;
      const row = desaMap.get(item.desa) ?? {
        name: item.desa,
        count: 0,
        loss: 0,
        kecamatan: item.kecamatan || '',
      };
      row.count++;
      row.loss += item.kerugianNominal;
      desaMap.set(item.desa, row);
    });

    const causeMap = new Map<string, RankingRow>();
    filteredIncidents.forEach((item) => {
      if (!item.penyebabRapih) return;
      const row = causeMap.get(item.penyebabRapih) ?? {
        name: item.penyebabRapih,
        count: 0,
        loss: 0,
      };
      row.count++;
      row.loss += item.kerugianNominal;
      causeMap.set(item.penyebabRapih, row);
    });

    return {
      kecRanking: Array.from(kecMap.values()).sort(byCountThenName),
      kecBaseTotal: kecScope.length,
      desaRanking: Array.from(desaMap.values()).sort(byCountThenName),
      desaBaseTotal: desaScope.length,
      causeRanking: Array.from(causeMap.values()).sort(byCountThenName),
    };
  }, [allIncidents, filteredIncidents, filters]);
}
