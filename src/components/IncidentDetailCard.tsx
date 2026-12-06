'use client';

import React, { useEffect, useState } from 'react';
import { IncidentItem } from '@/lib/types';
import { formatShortRupiah } from '@/lib/incidentUtils';

interface IncidentDetailCardProps {
  incident: IncidentItem | null;
  onClose: () => void;
}

export default function IncidentDetailCard({
  incident,
  onClose,
}: IncidentDetailCardProps) {
  // Di ponsel kartu ini berupa bottom sheet: ringkas dulu, detail lengkap bila diminta.
  const [expanded, setExpanded] = useState(false);
  const incidentId = incident?.id;
  useEffect(() => {
    setExpanded(false);
  }, [incidentId]);

  if (!incident) return null;

  const mapsLink =
    incident.lat !== null && incident.lng !== null
      ? `https://www.google.com/maps/search/?api=1&query=${incident.lat},${incident.lng}`
      : incident.mapsUrl && /^https?:\/\//i.test(incident.mapsUrl)
      ? incident.mapsUrl
      : '';

  const lossDisplay = incident.hasKerugian
    ? formatShortRupiah(incident.kerugianNominal)
    : incident.kerugianText;

  return (
    <aside
      className={`detail-drawer ${expanded ? 'detail-drawer--expanded' : ''}`}
      aria-label="Detail Kejadian"
    >
      <div className="detail-header">
        <div>
          <div className="detail-kicker">
            {incident.hari ? `${incident.hari}, ` : ''}
            {incident.tanggalFormatted} • {incident.pukulFormatted}
          </div>
          <h2 className="detail-title">{incident.objek}</h2>
        </div>

        <button
          type="button"
          className="detail-close-btn"
          onClick={onClose}
          aria-label="Tutup Detail"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>

      <div className="detail-badges">
        <span className="detail-pill detail-pill--cause">{incident.penyebabRapih}</span>
        <span className="detail-pill">{incident.objekRapih}</span>
      </div>

      <div className="detail-grid">
        <div className="detail-item detail-item--full">
          <span className="detail-label">Lokasi Kejadian</span>
          <span className="detail-val">{incident.lokasi}</span>
        </div>

        <div className="detail-item">
          <span className="detail-label">Waktu ke TKP</span>
          <span className="detail-val">
            {incident.waktuKeTkpMenit !== null ? `${incident.waktuKeTkpMenit} menit` : '-'}
          </span>
        </div>

        <div className="detail-item">
          <span className="detail-label">Taksiran Kerugian</span>
          <span className="detail-val detail-val--loss">{lossDisplay}</span>
        </div>

        <button
          type="button"
          className="detail-toggle"
          style={{ gridColumn: '1 / -1' }}
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? 'Ringkas ▴' : 'Lihat detail lengkap ▾'}
        </button>

        <div className="detail-more">
          {incident.wilayahRingkas && (
            <div className="detail-item detail-item--full">
              <span className="detail-label">Wilayah Administratif</span>
              <span className="detail-val">{incident.wilayahRingkas}</span>
            </div>
          )}

          <div className="detail-item">
            <span className="detail-label">Durasi Pemadaman</span>
            <span className="detail-val">
              {incident.durasiPemadamanMenit !== null
                ? `${incident.durasiPemadamanMenit} menit`
                : incident.durasi}
            </span>
          </div>

          <div className="detail-item">
            <span className="detail-label">Total Penanganan</span>
            <span className="detail-val">{incident.durasi}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">Luas Terbakar</span>
            <span className="detail-val">{incident.luas}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">Unit / Armada</span>
            <span className="detail-val">{incident.unit}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">Media Pemadam</span>
            <span className="detail-val">{incident.media}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">Peleton / Regu</span>
            <span className="detail-val">{incident.peleton}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">Jumlah Personel</span>
            <span className="detail-val">{incident.jumlahPersonel}</span>
          </div>

          <div className="detail-item detail-item--full">
            <span className="detail-label">Timeline Respons</span>
            <span className="detail-val">{incident.timeline}</span>
          </div>

          <div className="detail-item detail-item--full">
            <span className="detail-label">Unsur Eksternal</span>
            <span className="detail-val">{incident.unsurEksternal}</span>
          </div>
        </div>
      </div>

      {mapsLink && (
        <a
          href={mapsLink}
          target="_blank"
          rel="noopener noreferrer"
          className="detail-maps-link"
        >
          Buka Lokasi di Google Maps ↗
        </a>
      )}
    </aside>
  );
}