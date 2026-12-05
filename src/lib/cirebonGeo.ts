export interface AdminBoundaryFeature {
  type: 'Feature';
  properties: {
    name: string;
    level: 'city' | 'kecamatan';
    kecamatan?: string;
  };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export interface AdminBoundaryCollection {
  type: 'FeatureCollection';
  features: AdminBoundaryFeature[];
}

const CACHE_KEY = 'cirebon_admin_boundaries_v1';

const TARGET_KECAMATAN = [
  'Harjamukti',
  'Kejaksan',
  'Kesambi',
  'Lemahwungkuk',
  'Pekalipan',
];

function normalizeKecName(raw: string): string {
  const cleaned = raw
    .replace(/^(?:kecamatan|kec\.?)\s+/i, '')
    .replace(/\s+(?:kota\s+)?cirebon$/i, '')
    .trim();
  const found = TARGET_KECAMATAN.find(
    (k) => k.toLowerCase() === cleaned.toLowerCase()
  );
  return found || cleaned;
}

function sameCoord(a: number[], b: number[]): boolean {
  return Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
}

function stitchWaysToRings(ways: number[][][]): number[][][] {
  const pool = ways.map((w) => [...w]).filter((w) => w.length >= 2);
  const rings: number[][][] = [];

  while (pool.length > 0) {
    const ring = pool.shift()!;
    let extended = true;

    while (extended && !sameCoord(ring[0], ring[ring.length - 1])) {
      extended = false;
      const head = ring[0];
      const tail = ring[ring.length - 1];

      for (let i = 0; i < pool.length; i++) {
        const seg = pool[i];
        const segStart = seg[0];
        const segEnd = seg[seg.length - 1];

        if (sameCoord(tail, segStart)) {
          ring.push(...seg.slice(1));
          pool.splice(i, 1);
          extended = true;
          break;
        }
        if (sameCoord(tail, segEnd)) {
          ring.push(...[...seg].reverse().slice(1));
          pool.splice(i, 1);
          extended = true;
          break;
        }
        if (sameCoord(head, segEnd)) {
          ring.unshift(...seg.slice(0, -1));
          pool.splice(i, 1);
          extended = true;
          break;
        }
        if (sameCoord(head, segStart)) {
          ring.unshift(...[...seg].reverse().slice(0, -1));
          pool.splice(i, 1);
          extended = true;
          break;
        }
      }
    }

    if (ring.length >= 4) {
      if (!sameCoord(ring[0], ring[ring.length - 1])) {
        ring.push([...ring[0]]);
      }
      rings.push(ring);
    }
  }

  return rings;
}

async function fetchFromOverpass(): Promise<AdminBoundaryFeature[]> {
  const query = `
    [out:json][timeout:25];
    area["name"="Kota Cirebon"]["boundary"="administrative"]->.cityArea;
    (
      relation["name"="Kota Cirebon"]["boundary"="administrative"]["admin_level"="6"];
      relation(area.cityArea)["boundary"="administrative"]["admin_level"="7"];
    );
    out geom;
  `;

  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
  });

  if (!res.ok) return [];
  const data = await res.json();
  const elements = Array.isArray(data?.elements) ? data.elements : [];
  const features: AdminBoundaryFeature[] = [];

  for (const el of elements) {
    if (el.type !== 'relation' || !Array.isArray(el.members)) continue;
    const rawName: string = el.tags?.name || '';
    const adminLevel: string = String(el.tags?.admin_level || '');

    const outerWays: number[][][] = [];
    for (const m of el.members) {
      if (m.type === 'way' && m.role === 'outer' && Array.isArray(m.geometry)) {
        outerWays.push(m.geometry.map((pt: { lat: number; lon: number }) => [pt.lon, pt.lat]));
      }
    }

    const rings = stitchWaysToRings(outerWays);
    if (rings.length === 0) continue;

    const isCity = adminLevel === '6' || /^kota\s+cirebon$/i.test(rawName);
    const kecName = isCity ? undefined : normalizeKecName(rawName);

    features.push({
      type: 'Feature',
      properties: {
        name: isCity ? 'Kota Cirebon' : `Kecamatan ${kecName}`,
        level: isCity ? 'city' : 'kecamatan',
        kecamatan: kecName,
      },
      geometry:
        rings.length === 1
          ? { type: 'Polygon', coordinates: [rings[0]] }
          : { type: 'MultiPolygon', coordinates: rings.map((r) => [r]) },
    });
  }

  return features;
}

async function fetchSingleNominatim(
  query: string,
  level: 'city' | 'kecamatan',
  kecamatan?: string
): Promise<AdminBoundaryFeature | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=geojson&polygon_geojson=1&limit=1&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'id' },
    });
    if (!res.ok) return null;
    const geo = await res.json();
    const feat = geo?.features?.[0];
    if (
      !feat?.geometry ||
      (feat.geometry.type !== 'Polygon' && feat.geometry.type !== 'MultiPolygon')
    ) {
      return null;
    }
    return {
      type: 'Feature',
      properties: {
        name: level === 'city' ? 'Kota Cirebon' : `Kecamatan ${kecamatan}`,
        level,
        kecamatan,
      },
      geometry: feat.geometry,
    };
  } catch {
    return null;
  }
}

export async function loadCirebonAdminBoundaries(): Promise<AdminBoundaryCollection> {
  if (typeof window !== 'undefined') {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as AdminBoundaryCollection;
        if (Array.isArray(parsed?.features) && parsed.features.length >= 5) {
          return parsed;
        }
      }
    } catch {}
  }

  let features: AdminBoundaryFeature[] = [];
  try {
    features = await fetchFromOverpass();
  } catch {}

  // Lengkapi jika ada batas yang belum terambil dari Overpass
  const hasCity = features.some((f) => f.properties.level === 'city');
  if (!hasCity) {
    const cityFeat = await fetchSingleNominatim(
      'Kota Cirebon, Jawa Barat, Indonesia',
      'city'
    );
    if (cityFeat) features.push(cityFeat);
  }

  for (const kec of TARGET_KECAMATAN) {
    const exists = features.some(
      (f) => f.properties.kecamatan?.toLowerCase() === kec.toLowerCase()
    );
    if (!exists) {
      const kecFeat = await fetchSingleNominatim(
        `Kecamatan ${kec}, Kota Cirebon, Jawa Barat`,
        'kecamatan',
        kec
      );
      if (kecFeat) features.push(kecFeat);
    }
  }

  const collection: AdminBoundaryCollection = {
    type: 'FeatureCollection',
    features,
  };

  if (typeof window !== 'undefined' && features.length > 0) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(collection));
    } catch {}
  }

  return collection;
}