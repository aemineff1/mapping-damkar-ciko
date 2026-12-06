import DashboardClient from '@/components/DashboardClient';
import { parseIncidentsFromCsv } from '@/lib/incidentUtils';
import type { IncidentItem } from '@/lib/types';

export const revalidate = 60;

async function fetchInitialIncidents(): Promise<{
  incidents: IncidentItem[];
  fetchError: string | null;
}> {
  const csvUrl =
    process.env.SHEET_CSV_URL ||
    process.env.NEXT_PUBLIC_SHEET_CSV_URL ||
    '';

  if (!csvUrl) {
    return {
      incidents: [],
      fetchError: 'URL CSV Google Sheets belum dikonfigurasi.',
    };
  }

  try {
    const response = await fetch(csvUrl, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 60 },
    });

    if (!response.ok) {
      return {
        incidents: [],
        fetchError: `Gagal memuat data dari Google Sheets (HTTP ${response.status}).`,
      };
    }

    const csvText = await response.text();
    const incidents = parseIncidentsFromCsv(csvText);
    return { incidents, fetchError: null };
  } catch (err) {
    const isTimeout =
      err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      incidents: [],
      fetchError: isTimeout
        ? 'Koneksi ke Google Sheets melebihi batas waktu (8 detik).'
        : 'Terjadi gangguan jaringan saat memuat data kejadian.',
    };
  }
}

export default async function HomePage() {
  const { incidents, fetchError } = await fetchInitialIncidents();

  return (
    <DashboardClient
      initialIncidents={incidents}
      fetchError={fetchError}
    />
  );
}