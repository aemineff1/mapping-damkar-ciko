'use client';

import React, { useEffect, useRef } from 'react';
import { IncidentItem } from '@/lib/types';
import { formatShortRupiah } from '@/lib/incidentUtils';
import { getUiText, type AppLang } from '@/lib/i18n';

interface IncidentListProps {
  incidents: IncidentItem[];
  selectedId: string | null;
  onSelect: (item: IncidentItem) => void;
  lang?: AppLang;
}

export default function IncidentList({
  incidents,
  selectedId,
  onSelect,
  lang = 'id',
}: IncidentListProps) {
  const t = getUiText(lang);
  const activeCardRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    // Auto-scroll list hanya di desktop agar di mobile tidak menarik scroll menjauh dari peta
    if (
      selectedId &&
      activeCardRef.current &&
      typeof window !== 'undefined' &&
      window.innerWidth >= 1024
    ) {
      activeCardRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedId]);

  if (incidents.length === 0) {
    return (
      <div className="incident-list">
        <div className="incident-empty">
          {t.emptyList}
        </div>
      </div>
    );
  }

  return (
    <div className="incident-list" aria-label={t.listAria}>
      {incidents.map((item) => {
        const isSelected = item.id === selectedId;
        const lossLabel = item.hasKerugian
          ? formatShortRupiah(item.kerugianNominal)
          : item.kerugianText?.trim() || t.none;

        return (
          <button
            key={item.id}
            ref={isSelected ? activeCardRef : null}
            type="button"
            className={`incident-card ${isSelected ? 'incident-card--selected' : ''}`}
            onClick={() => onSelect(item)}
            aria-pressed={isSelected}
          >
            <div className="incident-card-top">
              <span className="incident-date">
                {item.hari ? `${item.hari}, ` : ''}
                {item.tanggalFormatted} • {item.pukulFormatted}
              </span>
              <span className="incident-badge">{item.penyebabRapih}</span>
            </div>

            <div className="incident-object">{item.objek}</div>

            <div className="incident-address" title={item.lokasi}>
              {item.lokasi}
            </div>

            <div className="incident-meta-row">
              <span className="incident-loss">{t.lossLabel} {lossLabel}</span>
              {!item.isInServiceArea && (
                <span className="incident-no-pin">{t.noPin}</span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}