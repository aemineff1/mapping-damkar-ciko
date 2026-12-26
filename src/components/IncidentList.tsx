'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IncidentItem } from '@/lib/types';
import { formatShortRupiah } from '@/lib/incidentUtils';
import { getUiText, type AppLang } from '@/lib/i18n';

const PAGE_SIZE = 20;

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
  const isEn = lang === 'en';
  const activeCardRef = useRef<HTMLButtonElement | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Reset pagination ke 20 item setiap hasil filter berubah.
  const listSig = useMemo(
    () => `${incidents.length}:${incidents[0]?.id ?? ''}:${incidents[incidents.length - 1]?.id ?? ''}`,
    [incidents]
  );
  const prevListSigRef = useRef(listSig);
  useEffect(() => {
    if (prevListSigRef.current !== listSig) {
      prevListSigRef.current = listSig;
      setVisibleCount(PAGE_SIZE);
    }
  }, [listSig]);

  // Jika user memilih pin di peta yang berada di luar batas tampilan saat ini, perluas otomatis.
  const selectedIndex = useMemo(
    () => (selectedId ? incidents.findIndex((i) => i.id === selectedId) : -1),
    [incidents, selectedId]
  );
  const effectiveVisibleCount =
    selectedIndex >= visibleCount ? selectedIndex + 1 : visibleCount;
  const displayedIncidents = useMemo(
    () => incidents.slice(0, effectiveVisibleCount),
    [incidents, effectiveVisibleCount]
  );
  const remainingCount = Math.max(0, incidents.length - displayedIncidents.length);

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
  }, [selectedId, displayedIncidents.length]);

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
      <div className="incident-list-summary" role="status">
        {isEn
          ? `Showing ${displayedIncidents.length} of ${incidents.length} incidents`
          : `Menampilkan ${displayedIncidents.length} dari ${incidents.length} kejadian`}
      </div>

      {displayedIncidents.map((item) => {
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

      {remainingCount > 0 && (
        <div className="incident-list-more">
          <button
            type="button"
            className="incident-more-btn"
            onClick={() => setVisibleCount(effectiveVisibleCount + PAGE_SIZE)}
          >
            {isEn
              ? `Show ${Math.min(PAGE_SIZE, remainingCount)} more`
              : `Tampilkan ${Math.min(PAGE_SIZE, remainingCount)} lagi`}
          </button>
          {remainingCount > PAGE_SIZE && (
            <button
              type="button"
              className="incident-more-btn incident-more-btn--ghost"
              onClick={() => setVisibleCount(incidents.length)}
            >
              {isEn ? `Show all (${incidents.length})` : `Tampilkan semua (${incidents.length})`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}