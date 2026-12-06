import React from 'react';

export type SummaryRow = readonly [name: string, count: number];

export interface TopSummary {
  topKec: SummaryRow[];
  maxKec: number;
  topDesa: SummaryRow[];
  maxDesa: number;
  topCauses: SummaryRow[];
  maxCause: number;
}

interface StatsSummaryProps {
  summary: TopSummary;
  /** Kelas pembungkus: menentukan di breakpoint mana ringkasan ini tampil (lihat stats.css). */
  className: string;
}

function SummaryCard({
  title,
  rows,
  max,
  tone,
}: {
  title: string;
  rows: SummaryRow[];
  max: number;
  tone: 'blue' | 'emerald' | 'amber';
}) {
  if (rows.length === 0) return null;
  return (
    <section className="summary-card" aria-label={title}>
      <h3 className="summary-title">{title}</h3>
      <div className="summary-list">
        {rows.map(([name, count]) => (
          <div key={name} className="summary-row">
            <div className="summary-meta">
              <span className="summary-name" title={name}>
                {name}
              </span>
              <span className="summary-val">{count} kejadian</span>
            </div>
            <div className="summary-track" aria-hidden="true">
              <div
                className={`summary-fill summary-fill--${tone}`}
                style={{ width: `${Math.round((count / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Ringkasan Top 3 kecamatan, kel/desa, dan penyebab. Dipakai di mobile (tab Statistik) dan desktop (panel lipat). */
export default function StatsSummary({ summary, className }: StatsSummaryProps) {
  return (
    <div className={className}>
      <SummaryCard title="Top 3 Kecamatan" rows={summary.topKec} max={summary.maxKec} tone="blue" />
      <SummaryCard
        title="Top 3 Kel/Desa"
        rows={summary.topDesa}
        max={summary.maxDesa}
        tone="emerald"
      />
      <SummaryCard
        title="Penyebab Dominan"
        rows={summary.topCauses}
        max={summary.maxCause}
        tone="amber"
      />
    </div>
  );
}
