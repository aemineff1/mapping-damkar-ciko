import React from 'react';
import type { AppLang } from '@/lib/i18n';

export type SummaryRow = readonly [name: string, count: number];

export interface TopSummary {
  topKec: SummaryRow[];
  maxKec: number;
  topDesa: SummaryRow[];
  maxDesa: number;
  topCauses: SummaryRow[];
  maxCause: number;
  /** Catatan di bawah kartu penyebab, mis. "Belum diketahui 18% · Lainnya 7%". */
  causeFootnote: string;
}

interface StatsSummaryProps {
  summary: TopSummary;
  /** Kelas pembungkus: menentukan di breakpoint mana ringkasan ini tampil (lihat stats.css). */
  className: string;
  lang?: AppLang;
}

function SummaryCard({
  title,
  rows,
  max,
  tone,
  footer,
  isEn,
}: {
  title: string;
  rows: SummaryRow[];
  max: number;
  tone: 'blue' | 'emerald' | 'amber';
  footer?: string;
  isEn: boolean;
}) {
  if (rows.length === 0 && !footer) return null;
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
              <span className="summary-val">
                {count} {isEn ? 'incidents' : 'kejadian'}
              </span>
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
      {rows.length === 0 && (
        <p className="summary-footer">
          {isEn ? 'No known causes yet.' : 'Belum ada penyebab yang diketahui.'}
        </p>
      )}
      {footer && <p className="summary-footer">{footer}</p>}
    </section>
  );
}

/** Ringkasan Top 3 kecamatan, kel/desa, dan penyebab. Dipakai di mobile (tab Statistik) dan desktop (panel lipat). */
export default function StatsSummary({ summary, className, lang = 'id' }: StatsSummaryProps) {
  const isEn = lang === 'en';
  return (
    <div className={className}>
      <SummaryCard
        title={isEn ? 'Top 3 Districts' : 'Top 3 Kecamatan'}
        rows={summary.topKec}
        max={summary.maxKec}
        tone="blue"
        isEn={isEn}
      />
      <SummaryCard
        title={isEn ? 'Top 3 Villages' : 'Top 3 Kel/Desa'}
        rows={summary.topDesa}
        max={summary.maxDesa}
        tone="emerald"
        isEn={isEn}
      />
      <SummaryCard
        title={isEn ? 'Top Causes' : 'Penyebab Dominan'}
        rows={summary.topCauses}
        max={summary.maxCause}
        tone="amber"
        footer={summary.causeFootnote}
        isEn={isEn}
      />
    </div>
  );
}
