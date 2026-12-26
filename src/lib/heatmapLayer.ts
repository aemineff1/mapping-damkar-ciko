import L from 'leaflet';

export interface HeatmapPoint {
  lat: number;
  lng: number;
  intensity?: number;
}

const GRADIENT_STOPS: [number, [number, number, number]][] = [
  [0.0, [59, 130, 246]], // biru
  [0.28, [34, 211, 238]], // cyan
  [0.52, [250, 204, 21]], // kuning
  [0.75, [249, 115, 22]], // oranye
  [1.0, [220, 38, 38]], // merah
];

function buildGradientLut(): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let stopA = GRADIENT_STOPS[0];
    let stopB = GRADIENT_STOPS[GRADIENT_STOPS.length - 1];
    for (let s = 0; s < GRADIENT_STOPS.length - 1; s++) {
      if (t >= GRADIENT_STOPS[s][0] && t <= GRADIENT_STOPS[s + 1][0]) {
        stopA = GRADIENT_STOPS[s];
        stopB = GRADIENT_STOPS[s + 1];
        break;
      }
    }
    const span = stopB[0] - stopA[0] || 1;
    const localT = (t - stopA[0]) / span;
    const offset = i * 4;
    lut[offset] = Math.round(stopA[1][0] + (stopB[1][0] - stopA[1][0]) * localT);
    lut[offset + 1] = Math.round(stopA[1][1] + (stopB[1][1] - stopA[1][1]) * localT);
    lut[offset + 2] = Math.round(stopA[1][2] + (stopB[1][2] - stopA[1][2]) * localT);
    lut[offset + 3] = Math.min(220, Math.round(Math.pow(t, 0.72) * 235));
  }
  return lut;
}

const GRADIENT_LUT = buildGradientLut();

/**
 * Layer heatmap ringan berbasis HTML5 Canvas untuk Leaflet (tanpa dependensi tambahan).
 * Menggambar kepadatan titik kejadian yang mengikuti zoom dan filter aktif.
 */
export class HeatmapCanvasOverlay {
  private map: L.Map;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private points: HeatmapPoint[] = [];
  private visible = false;
  private onMoveHandler: () => void;

  constructor(map: L.Map) {
    this.map = map;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'leaflet-heatmap-layer';
    this.canvas.style.position = 'absolute';
    this.canvas.style.pointerEvents = 'none';
    this.canvas.style.zIndex = '350';
    this.canvas.style.display = 'none';
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });

    const pane = map.getPanes().overlayPane;
    pane.appendChild(this.canvas);

    this.onMoveHandler = () => this.redraw();
    map.on('moveend zoomend resize', this.onMoveHandler);
  }

  setPoints(points: HeatmapPoint[]): void {
    this.points = points;
    this.redraw();
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.canvas.style.display = visible ? 'block' : 'none';
    if (visible) {
      this.redraw();
    }
  }

  redraw(): void {
    if (!this.visible || !this.ctx) return;

    const size = this.map.getSize();
    const width = Math.max(1, size.x);
    const height = Math.max(1, size.y);
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const pxW = Math.round(width * dpr);
    const pxH = Math.round(height * dpr);

    if (this.canvas.width !== pxW || this.canvas.height !== pxH) {
      this.canvas.width = pxW;
      this.canvas.height = pxH;
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }

    const topLeft = this.map.containerPointToLayerPoint([0, 0]);
    L.DomUtil.setPosition(this.canvas, topLeft);

    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pxW, pxH);

    if (this.points.length === 0) return;

    const zoom = this.map.getZoom();
    // Radius adaptif agar tetap halus saat kota di-zoom out maupun saat zoom in ke kelurahan.
    const radius = Math.max(18, Math.min(44, Math.round(16 + (zoom - 11) * 4.5))) * dpr;
    const baseAlpha = zoom >= 14 ? 0.34 : 0.24;

    for (const pt of this.points) {
      const containerPt = this.map.latLngToContainerPoint([pt.lat, pt.lng]);
      const x = containerPt.x * dpr;
      const y = containerPt.y * dpr;
      if (
        x < -radius ||
        y < -radius ||
        x > pxW + radius ||
        y > pxH + radius
      ) {
        continue;
      }

      const alpha = Math.min(0.65, baseAlpha * (pt.intensity ?? 1));
      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      grad.addColorStop(0, `rgba(0,0,0,${alpha})`);
      grad.addColorStop(0.55, `rgba(0,0,0,${alpha * 0.42})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    const img = ctx.getImageData(0, 0, pxW, pxH);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;
      const lutIdx = a * 4;
      data[i] = GRADIENT_LUT[lutIdx];
      data[i + 1] = GRADIENT_LUT[lutIdx + 1];
      data[i + 2] = GRADIENT_LUT[lutIdx + 2];
      data[i + 3] = GRADIENT_LUT[lutIdx + 3];
    }
    ctx.putImageData(img, 0, 0);
  }

  remove(): void {
    this.map.off('moveend zoomend resize', this.onMoveHandler);
    this.canvas.remove();
  }
}
