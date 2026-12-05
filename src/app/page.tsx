import { Suspense } from 'react';
import { connection } from 'next/server';
import DashboardClient from '@/components/DashboardClient';
import { parseCsvToObjects } from '@/lib/csvParser';
import { mapSheetRowToIncident } from '@/lib/incidentUtils';
import { IncidentItem } from '@/lib/types';

interface LoadResult {
  incidents: IncidentItem[];
  fetchError: string | null;
}

async function getIncidents(): Promise<LoadResult> {
  await connection();

  const csvUrl = process.env.SHEET_CSV_URL || process.env.NEXT_PUBLIC_SHEET_CSV_URL;
  if (!csvUrl) {
    return {
      incidents: [],
      fetchError: 'Variabel SHEET_CSV_URL belum diatur di .env.local.',
    };
  }

  try {
    const res = await fetch(csvUrl, { cache: 'no-store' });
    if (!res.ok) {
      return {
        incidents: [],
        fetchError: `Gagal mengunduh CSV dari Google Sheets (HTTP ${res.status}).`,
      };
    }

    const csvText = await res.text();
    const rows = parseCsvToObjects(csvText);

    return {
      incidents: rows.map((row, idx) => mapSheetRowToIncident(row, idx)),
      fetchError: null,
    };
  } catch (err) {
    return {
      incidents: [],
      fetchError:
        err instanceof Error
          ? `Gagal terhubung ke sumber data: ${err.message}`
          : 'Terjadi gangguan jaringan saat memuat data.',
    };
  }
}

async function IncidentsContent() {
  const { incidents, fetchError } = await getIncidents();
  return <DashboardClient initialIncidents={incidents} fetchError={fetchError} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#f8fafc',
            color: '#0f172a',
            fontSize: '14px',
            fontWeight: 600,
          }}
        >
          Memuat data pemetaan Damkar Cirebon...
        </div>
      }
    >
      <IncidentsContent />
    </Suspense>
  );
}