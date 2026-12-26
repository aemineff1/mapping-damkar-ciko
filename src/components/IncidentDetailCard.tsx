'use client';

import React, { useState } from 'react';
import { IncidentItem } from '@/lib/types';
import { formatDurationMinutes, formatShortRupiah } from '@/lib/incidentUtils';
import { formatCasualtyLine, hasCasualtyRecord } from '@/lib/incidentStats';
import { getUiText, type AppLang } from '@/lib/i18n';

interface IncidentDetailCardProps {
  incident: IncidentItem | null;
  onClose: () => void;
  lang?: AppLang;
}

export default function IncidentDetailCard({
  incident,
  onClose,
  lang = 'id',
}: IncidentDetailCardProps) {
  const t = getUiText(lang);
  // Di ponsel kartu ini berupa bottom sheet: ringkas dulu, detail lengkap bila diminta.
  // Reset otomatis ditangani via prop key={selectedIncident?.id} di DashboardClient.
  const [expanded, setExpanded] = useState(false);

  if (!incident) return null;

  const mapsLink =
    incident.lat !== null && incident.lng !== null
      ? `https://www.google.com/maps/search/?api=1&query=${incident.lat},${incident.lng}`
      : incident.mapsUrl && /^https?:\/\//i.test(incident.mapsUrl)
      ? incident.mapsUrl
      : '';

  // Waktu ke TKP: durasi tercatat → tampil menit; jam ada tapi selisihnya tak wajar → minta dicek;
  // selain itu "Belum dicatat" (bukan "-" yang ambigu antara kosong dan tidak berlaku).
  const hasBothTimes = Boolean(incident.berangkatPukul && incident.tibaPukul);
  const tkpValue =
    incident.waktuKeTkpMenit !== null
      ? `${incident.waktuKeTkpMenit} ${lang === 'en' ? 'min' : 'menit'}`
      : hasBothTimes
        ? t.checkData
        : t.notRecorded;
  const tkpIsEmpty = incident.waktuKeTkpMenit === null;
  const tkpSub = [
    incident.posBerangkat ? `${lang === 'en' ? 'from' : 'dari'} ${incident.posBerangkat}` : '',
    hasBothTimes ? `${incident.berangkatPukul} → ${incident.tibaPukul} WIB` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const lukaTotal = (incident.korbanLukaBakar ?? 0) + (incident.korbanLukaLain ?? 0);
  const casualtyLine = formatCasualtyLine(incident);

  // Timeline respons: setiap langkah tampil walau belum dicatat, agar kelengkapan laporan terlihat.
  const timelineSteps: { label: string; time: string }[] = [
    ...(incident.pukul && incident.pukul !== '00:00'
      ? [{ label: lang === 'en' ? 'Reported' : 'Kejadian dilaporkan', time: incident.pukul }]
      : []),
    {
      label: `${lang === 'en' ? 'Departed' : 'Berangkat'}${incident.posBerangkat ? ` ${lang === 'en' ? 'from' : 'dari'} ${incident.posBerangkat}` : ''}`,
      time: incident.berangkatPukul,
    },
    { label: lang === 'en' ? 'Arrived on scene' : 'Tiba di lokasi', time: incident.tibaPukul },
    { label: lang === 'en' ? 'Extinguishing started' : 'Awal pemadaman', time: incident.awalPemadamanPukul },
    { label: lang === 'en' ? 'Cooling started' : 'Awal pendinginan', time: incident.awalPendinginanPukul },
    { label: lang === 'en' ? 'Operation completed' : 'Selesai operasi', time: incident.selesaiPukul },
  ];

  const lossDisplay = incident.hasKerugian
    ? formatShortRupiah(incident.kerugianNominal)
    : incident.kerugianText;
  const lossNote =
    incident.kerugianStatus === 'review'
      ? t.lossReviewNote
      : incident.kerugianStatus === 'unknown'
        ? t.lossUnknownNote
        : '';

  return (
    <aside
      className={`detail-drawer ${expanded ? 'detail-drawer--expanded' : ''}`}
      aria-label={t.detailAria}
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
          aria-label={t.closeDetail}
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>

      <div className="detail-badges">
        <span className="detail-pill detail-pill--cause">{incident.penyebabRapih}</span>
        <span className="detail-pill">{incident.objekRapih}</span>
        {(incident.korbanMeninggal ?? 0) > 0 && (
          <span className="detail-pill detail-pill--danger">
            {incident.korbanMeninggal} {lang === 'en' ? 'fatalities' : 'meninggal'}
          </span>
        )}
        {lukaTotal > 0 && (
          <span className="detail-pill detail-pill--warn">
            {lukaTotal} {lang === 'en' ? 'injured' : 'luka'}
          </span>
        )}
      </div>

      {(incident.sumberTitik || incident.tanggalSumber) && (
        <div className="accuracy-row">
          {incident.sumberTitik && (
            <span className="acc-badge">
              {lang === 'en' ? 'Pin' : 'Titik'}: {incident.sumberTitik}
            </span>
          )}
          {incident.tanggalSumber && (
            <span className="acc-badge">
              {lang === 'en' ? 'Date' : 'Tgl'}: {incident.tanggalSumber}
            </span>
          )}
        </div>
      )}

      <div className="detail-grid">
        <div className="detail-item detail-item--full">
          <span className="detail-label">{t.location}</span>
          <span className="detail-val">{incident.lokasi}</span>
        </div>

        <div className="detail-item">
          <span className="detail-label">{t.responseTime}</span>
          <span className={`detail-val ${tkpIsEmpty ? 'detail-val--muted' : ''}`}>{tkpValue}</span>
          {incident.waktuKeTkpMenit !== null && (
            <span
              className={`spm-inline ${incident.waktuKeTkpMenit <= 15 ? 'spm-inline--ok' : 'spm-inline--warn'}`}
            >
              {incident.waktuKeTkpMenit <= 15
                ? lang === 'en'
                  ? 'Meets SPM ≤ 15 min'
                  : 'Memenuhi SPM ≤ 15 mnt'
                : lang === 'en'
                  ? 'Exceeds 15 min'
                  : 'Melebihi 15 mnt'}
            </span>
          )}
          {tkpSub && <span className="detail-sub">{tkpSub}</span>}
        </div>

        <div className="detail-item">
          <span className="detail-label">{t.estimatedLoss}</span>
          <span
            className={`detail-val detail-val--loss ${incident.hasKerugian ? '' : 'detail-val--muted'}`}
          >
            {lossDisplay}
          </span>
          {lossNote && <span className="detail-sub">{lossNote}</span>}
        </div>

        <button
          type="button"
          className="detail-toggle"
          style={{ gridColumn: '1 / -1' }}
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
        >
          {expanded ? t.expandLess : t.expandMore}
        </button>

        <div className="detail-more">
          {incident.wilayahRingkas && (
            <div className="detail-item detail-item--full">
              <span className="detail-label">{t.adminArea}</span>
              <span className="detail-val">{incident.wilayahRingkas}</span>
            </div>
          )}

          <div className="detail-item">
            <span className="detail-label">{t.handlingDuration}</span>
            <span className="detail-val">{incident.durasi}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">{t.totalOnScene}</span>
            <span className="detail-val">
              {incident.totalDiLokasiMenit !== null
                ? formatDurationMinutes(incident.totalDiLokasiMenit)
                : '-'}
            </span>
            <span className="detail-sub">{t.sinceArrival}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">{t.burnedArea}</span>
            <span className="detail-val">{incident.luas}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">{t.unitFleet}</span>
            <span className="detail-val">{incident.unit}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">{t.platoon}</span>
            <span className="detail-val">{incident.peleton}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">{t.personnel}</span>
            <span className="detail-val">{incident.jumlahPersonel}</span>
          </div>

          <div className="detail-item">
            <span className="detail-label">{t.casualties}</span>
            {!hasCasualtyRecord(incident) ? (
              <span className="detail-val detail-val--muted">{t.notRecorded}</span>
            ) : casualtyLine ? (
              <span className="detail-val">{casualtyLine}</span>
            ) : (
              <span className="detail-val">{t.noCasualties}</span>
            )}
            {incident.korbanAmbigu && (
              <span className="detail-sub">{t.casualtyAmbiguous}</span>
            )}
          </div>

          <div className="detail-item detail-item--full">
            <span className="detail-label">{t.timelineTitle}</span>
            <ol className="detail-steps">
              {timelineSteps.map((step) => (
                <li key={step.label} className="detail-step">
                  <span className="detail-step-label">{step.label}</span>
                  <span className={`detail-step-val ${step.time ? '' : 'detail-step-val--muted'}`}>
                    {step.time ? `${step.time} WIB` : t.notRecorded}
                  </span>
                </li>
              ))}
              {incident.waktuKeTkpMenit !== null && (
                <li className="detail-step">
                  <span className="detail-step-label">{t.responseTime}</span>
                  <span className="detail-step-val">
                    {incident.waktuKeTkpMenit} {lang === 'en' ? 'min' : 'menit'}
                  </span>
                </li>
              )}
            </ol>
            {incident.timeline && <span className="detail-sub">{incident.timeline}</span>}
          </div>

          <div className="detail-item detail-item--full">
            <span className="detail-label">{t.externalSupport}</span>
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
          {t.openMaps}
        </a>
      )}
    </aside>
  );
}