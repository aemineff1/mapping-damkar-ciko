import DashboardClient from '@/components/DashboardClient';
import { parseIncidentsDetailed } from '@/lib/incidentUtils';
import type { IncidentItem } from '@/lib/types';

export const revalidate = 60;

async function fetchInitialIncidents(): Promise<{
  incidents: IncidentItem[];
  duplicatesHidden: number;
  fetchError: string | null;
}> {
  const csvUrl =
    process.env.SHEET_CSV_URL ||
    process.env.NEXT_PUBLIC_SHEET_CSV_URL ||
    '';

  if (!csvUrl) {
    return {
      incidents: [],
      duplicatesHidden: 0,
      fetchError: 'URL CSV Google Sheets belum dikonfigurasi.',
    };
  }

  try {
    const response = await fetch(csvUrl, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 60, tags: ['incidents'] },
    });

    if (!response.ok) {
      return {
        incidents: [],
        duplicatesHidden: 0,
        fetchError: `Gagal memuat data dari Google Sheets (HTTP ${response.status}).`,
      };
    }

    const csvText = await response.text();
    const { incidents, duplicatesHidden } = parseIncidentsDetailed(csvText);
    return { incidents, duplicatesHidden, fetchError: null };
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      incidents: [],
      duplicatesHidden: 0,
      fetchError: isTimeout
        ? 'Koneksi ke Google Sheets melebihi batas waktu (8 detik).'
        : 'Terjadi gangguan jaringan saat memuat data kejadian.',
    };
  }
}

export default async function HomePage() {
  const { incidents, duplicatesHidden, fetchError } = await fetchInitialIncidents();

  return (
    <DashboardClient
      initialIncidents={incidents}
      duplicatesHidden={duplicatesHidden}
      fetchError={fetchError}
    />
  );
}