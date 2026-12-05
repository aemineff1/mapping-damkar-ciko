import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.join(process.cwd(), 'public', 'geo');
fs.mkdirSync(OUT_DIR, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const KELURAHAN_LIST = [
  'Kesambi', 'Drajat', 'Karyamulya', 'Pekiringan', 'Sunyaragi',
  'Harjamukti', 'Argasunya', 'Kalijaga', 'Kecapi', 'Larangan',
  'Kejaksan', 'Kebonbaru', 'Kesenden', 'Sukapura',
  'Lemahwungkuk', 'Kasepuhan', 'Panjunan', 'Pegambiran',
  'Pekalipan', 'Jagasatru', 'Pulasaren', 'Pekalangan',
];

async function fetchKelurahanViaNominatim() {
  const elements = [];

  for (const kel of KELURAHAN_LIST) {
    const q = `Kelurahan ${kel}, Kota Cirebon, Jawa Barat`;
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&polygon_geojson=1&limit=3&countrycodes=id&q=${encodeURIComponent(q)}`;

    console.log(`Mengambil batas Kelurahan ${kel}...`);
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'DamkarCirebonMapBuilder/1.0 (dpkp-kota-cirebon-local-build)',
        'Accept-Language': 'id',
      },
    });

    if (!res.ok) {
      console.log(`⚠️ Gagal HTTP ${res.status} untuk ${kel}, lanjut...`);
      await sleep(2000);
      continue;
    }

    const list = await res.json();
    const hit = list.find(
      (item) =>
        item.geojson &&
        (item.geojson.type === 'Polygon' || item.geojson.type === 'MultiPolygon')
    );

    if (hit) {
      const polygons =
        hit.geojson.type === 'Polygon' ? [hit.geojson.coordinates] : hit.geojson.coordinates;

      const members = [];
      polygons.forEach((poly) => {
        if (poly[0] && poly[0].length >= 4) {
          members.push({
            role: 'outer',
            geometry: poly[0].map(([lon, lat]) => ({ lat, lon })),
          });
        }
      });

      elements.push({
        type: 'relation',
        id: hit.osm_id || elements.length + 1,
        tags: { name: kel, admin_level: '7', boundary: 'administrative' },
        members,
      });
      console.log(`✅ ${kel} OK`);
    } else {
      console.log(`⚠️ Poligon ${kel} tidak ditemukan di Nominatim`);
    }

    await sleep(1300); // Wajib >= 1 detik sesuai aturan Nominatim
  }

  return { version: 0.6, generator: 'NominatimStaticBuilder', elements };
}

const kelData = await fetchKelurahanViaNominatim();
fs.writeFileSync(path.join(OUT_DIR, 'kelurahan.json'), JSON.stringify(kelData));
console.log(`\n🎉 Tersimpan public/geo/kelurahan.json (${kelData.elements.length}/22 kelurahan)`);