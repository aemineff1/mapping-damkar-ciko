export type AdminBoundaryLevel = 'city' | 'kecamatan' | 'desa';

export interface AdminBoundaryProperties {
  name: string;
  level: AdminBoundaryLevel;
  kecamatan?: string;
  kabupaten?: string;
}

export interface AdminBoundaryFeature {
  type: 'Feature';
  properties: AdminBoundaryProperties;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export interface AdminBoundaryCollection {
  type: 'FeatureCollection';
  features: AdminBoundaryFeature[];
}

const CACHE_KEY = 'firemap-cirebon-admin-boundaries-v5';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

const KELURAHAN_TO_KEC_KOTA: Record<string, string> = {
  kesambi: 'Kesambi',
  drajat: 'Kesambi',
  karyamulya: 'Kesambi',
  pekiringan: 'Kesambi',
  sunyaragi: 'Kesambi',
  harjamukti: 'Harjamukti',
  argasunya: 'Harjamukti',
  kalijaga: 'Harjamukti',
  kecapi: 'Harjamukti',
  larangan: 'Harjamukti',
  kejaksan: 'Kejaksan',
  kebonbaru: 'Kejaksan',
  'kebon baru': 'Kejaksan',
  kesenden: 'Kejaksan',
  sukapura: 'Kejaksan',
  lemahwungkuk: 'Lemahwungkuk',
  kasepuhan: 'Lemahwungkuk',
  kesepuhan: 'Lemahwungkuk',
  panjunan: 'Lemahwungkuk',
  pegambiran: 'Lemahwungkuk',
  pekalipan: 'Pekalipan',
  jagasatru: 'Pekalipan',
  pulasaren: 'Pekalipan',
  pekalangan: 'Pekalipan',
};

const CANONICAL_KELURAHAN_NAME: Record<string, string> = {
  kesepuhan: 'Kasepuhan',
  'kebon baru': 'Kebonbaru',
  karyamula: 'Karyamulya',
};

function cleanRegionName(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/^(?:Kota|Kabupaten|Kab\.?|Kecamatan|Kec\.?|Kelurahan|Kel\.?|Desa)\s+/i, '')
    .trim();
  return CANONICAL_KELURAHAN_NAME[cleaned.toLowerCase()] || cleaned;
}

function stitchOuterWays(
  members: Array<{ role?: string; geometry?: Array<{ lat: number; lon: number }> }>
): number[][][] {
  const segments: number[][][] = [];

  members.forEach((m) => {
    // Beberapa relasi batas di OSM (termasuk Kasepuhan) memakai role kosong ("") untuk garis luar.
    const role = (m.role || '').trim();
    if (role && role !== 'outer') return;
    if (!Array.isArray(m.geometry) || m.geometry.length < 2) return;
    const coords = m.geometry.map((pt) => [pt.lon, pt.lat]);
    segments.push(coords);
  });

  if (segments.length === 0) return [];

  const rings: number[][][] = [];
  const used = new Array(segments.length).fill(false);

  const isSamePt = (a: number[], b: number[]) =>
    Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;

  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const ring = [...segments[i]];

    let extended = true;
    while (extended && !isSamePt(ring[0], ring[ring.length - 1])) {
      extended = false;
      const tail = ring[ring.length - 1];

      for (let j = 0; j < segments.length; j++) {
        if (used[j]) continue;
        const cand = segments[j];
        if (isSamePt(tail, cand[0])) {
          ring.push(...cand.slice(1));
          used[j] = true;
          extended = true;
          break;
        }
        if (isSamePt(tail, cand[cand.length - 1])) {
          const rev = [...cand].reverse();
          ring.push(...rev.slice(1));
          used[j] = true;
          extended = true;
          break;
        }
      }
    }

    if (ring.length >= 4) {
      if (!isSamePt(ring[0], ring[ring.length - 1])) {
        ring.push([...ring[0]]);
      }
      rings.push(ring);
    }
  }

  return rings;
}

function parseElementsToFeatures(
  elements: Array<{
    tags?: Record<string, string>;
    members?: Array<{ role?: string; geometry?: Array<{ lat: number; lon: number }> }>;
  }>,
  forcedLevel?: 'city' | 'kecamatan' | 'desa'
): AdminBoundaryFeature[] {
  const features: AdminBoundaryFeature[] = [];
  const seenKeys = new Set<string>();

  elements.forEach((el) => {
    const tags = el.tags || {};
    const adminLevel = tags.admin_level;
    const rawName = tags.name || tags['name:id'] || '';
    if (!rawName || !el.members) return;

    const effectiveLevel =
      forcedLevel ||
      (adminLevel === '5'
        ? 'city'
        : adminLevel === '6'
          ? 'kecamatan'
          : adminLevel === '7' || adminLevel === '8'
            ? 'desa'
            : undefined);

    if (!effectiveLevel) return;

    // Jika admin_level=8 dari Overpass, ambil hanya kelurahan resmi Kota Cirebon (hindari RW/dusun).
    if (!forcedLevel && adminLevel === '8') {
      const candidate = cleanRegionName(rawName).toLowerCase();
      if (!KELURAHAN_TO_KEC_KOTA[candidate]) return;
    }

    const rings = stitchOuterWays(el.members);
    if (rings.length === 0) return;

    const geometry =
      rings.length === 1
        ? { type: 'Polygon' as const, coordinates: [rings[0]] }
        : {
            type: 'MultiPolygon' as const,
            coordinates: rings.map((r) => [r]),
          };

    if (effectiveLevel === 'city') {
      const dedupeKey = `city:${rawName.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      features.push({
        type: 'Feature',
        properties: {
          name: rawName,
          level: 'city',
          kabupaten: rawName,
        },
        geometry,
      });
    } else if (effectiveLevel === 'kecamatan') {
      const kecName = cleanRegionName(rawName);
      const dedupeKey = `kec:${kecName.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      features.push({
        type: 'Feature',
        properties: {
          name: kecName,
          level: 'kecamatan',
          kecamatan: kecName,
        },
        geometry,
      });
    } else if (effectiveLevel === 'desa') {
      const desaName = cleanRegionName(rawName);
      const mappedKec =
        KELURAHAN_TO_KEC_KOTA[desaName.toLowerCase()] ||
        cleanRegionName(tags['is_in:district'] || '');
      const isKota = Boolean(KELURAHAN_TO_KEC_KOTA[desaName.toLowerCase()]);
      const dedupeKey = `desa:${desaName.toLowerCase()}:${mappedKec.toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);

      features.push({
        type: 'Feature',
        properties: {
          name: desaName,
          level: 'desa',
          kecamatan: mappedKec,
          kabupaten: isKota ? 'Kota Cirebon' : 'Kab. Cirebon',
        },
        geometry,
      });
    }
  });

  return features;
}

async function loadFromStaticFiles(): Promise<AdminBoundaryFeature[]> {
  const sources: Array<{ url: string; level: 'city' | 'kecamatan' | 'desa' }> = [
    { url: '/geo/kota.json', level: 'city' },
    { url: '/geo/kecamatan.json', level: 'kecamatan' },
    { url: '/geo/kelurahan.json', level: 'desa' },
  ];

  const allFeatures: AdminBoundaryFeature[] = [];

  for (const src of sources) {
    try {
      const res = await fetch(src.url, { cache: 'force-cache' });
      if (!res.ok) continue;
      const json = await res.json();
      const elements = Array.isArray(json?.elements) ? json.elements : [];
      allFeatures.push(...parseElementsToFeatures(elements, src.level));
    } catch {
      // Lanjut ke file berikutnya
    }
  }

  return allFeatures;
}

export async function loadCirebonAdminBoundaries(): Promise<AdminBoundaryCollection> {
  if (typeof window !== 'undefined') {
    try {
      const rawCache = localStorage.getItem(CACHE_KEY);
      if (rawCache) {
        const parsed = JSON.parse(rawCache) as {
          timestamp: number;
          data: AdminBoundaryCollection;
        };
        if (
          parsed?.data?.features?.length > 0 &&
          Date.now() - parsed.timestamp < CACHE_TTL_MS
        ) {
          return parsed.data;
        }
      }
    } catch {
      // Abaikan error storage
    }
  }

  // 1. Utamakan file statis lokal di public/geo/*.json jika tersedia
  const staticFeatures = await loadFromStaticFiles();
  if (staticFeatures.length > 0) {
    const collection: AdminBoundaryCollection = {
      type: 'FeatureCollection',
      features: staticFeatures,
    };
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ timestamp: Date.now(), data: collection })
        );
      } catch {
        // Abaikan jika quota localStorage penuh
      }
    }
    return collection;
  }

  // 2. Fallback ke Overpass API (mencakup admin_level 7 & 8 agar Kelurahan Kasepuhan ikut terbaca)
  const overpassQuery = `
    [out:json][timeout:25];
    (
      relation["boundary"="administrative"]["admin_level"="5"]["name"~"Kota Cirebon",i];
      relation["boundary"="administrative"]["admin_level"="6"](-6.82,108.45,-6.66,108.62);
      relation["boundary"="administrative"]["admin_level"~"^(7|8)$"](-6.82,108.45,-6.66,108.62);
    );
    out geom;
  `;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(overpassQuery)}`,
    });

    if (!res.ok) {
      throw new Error(`Overpass HTTP ${res.status}`);
    }

    const json = await res.json();
    const elements = Array.isArray(json?.elements) ? json.elements : [];
    const features = parseElementsToFeatures(elements);

    const collection: AdminBoundaryCollection = {
      type: 'FeatureCollection',
      features,
    };

    if (typeof window !== 'undefined' && features.length > 0) {
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ timestamp: Date.now(), data: collection })
        );
      } catch {
        // Abaikan jika quota localStorage penuh
      }
    }

    return collection;
  } catch {
    return { type: 'FeatureCollection', features: [] };
  }
}