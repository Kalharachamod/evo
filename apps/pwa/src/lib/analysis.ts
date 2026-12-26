import type { CropId, Detection, Scan, Severity } from '@/types';
import { DISEASE_BY_ID } from '@/data/diseases';
import { uid } from '@/store/useAppStore';

/**
 * PHOTO MEASUREMENT ENGINE (runs in the browser, works offline)
 * -------------------------------------------------------------
 *  - Lesion heat-map + affected-area % + image quality from the real photo pixels
 *    (colour heuristic: brown/yellow tissue vs green tissue, Laplacian sharpness).
 *  - Plant check (share of green plant tissue) to reject non-crop photos.
 * Disease identification is done by the AI backend (POST /scan, see lib/aiScan.ts).
 */

export const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '');

export interface AnalysisResult {
  scan: Scan;
  heatmap: string; // data URL
  original: string; // data URL (resized)
  demo: boolean;
  isPlant: boolean;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read this image. Try a JPG, PNG or WebP photo.'));
    img.src = src;
  });
}

function toCanvas(img: HTMLImageElement, max: number) {
  const w0 = img.naturalWidth || img.width || max;
  const h0 = img.naturalHeight || img.height || max;
  const s = Math.min(1, max / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * s));
  const h = Math.max(1, Math.round(h0 * s));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  return { c, ctx, w, h };
}

/** Resize a photo and return it as a JPEG data URL (for sending to the AI). */
export async function toJpegDataUrl(src: string, max = 1280) {
  const img = await loadImage(src);
  const { c } = toCanvas(img, max);
  return c.toDataURL('image/jpeg', 0.85);
}

export function makeThumb(img: HTMLImageElement, size = 160) {
  const { c } = toCanvas(img, size);
  return c.toDataURL('image/jpeg', 0.75);
}

/** Box blur on a Float32 mask (separable, a few passes ≈ gaussian). */
function blur(mask: Float32Array, w: number, h: number, r: number, passes = 3) {
  let a = mask;
  let b = new Float32Array(a.length);
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += a[y * w + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        b[y * w + x] = acc / (2 * r + 1);
        acc += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)];
      }
    }
    [a, b] = [b, a];
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += a[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        b[y * w + x] = acc / (2 * r + 1);
        acc += a[Math.min(h - 1, y + r + 1) * w + x] - a[Math.max(0, y - r) * w + x];
      }
    }
    [a, b] = [b, a];
  }
  return a;
}

/** jet-like colour map: blue → cyan → green → yellow → red */
function heatColor(v: number): [number, number, number] {
  const t = Math.min(1, Math.max(0, v));
  const r = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * t - 3)));
  const g = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * t - 2)));
  const b = Math.min(1, Math.max(0, 1.5 - Math.abs(4 * t - 1)));
  return [r * 255, g * 255, b * 255];
}

export function severityFromArea(pct: number): Severity {
  if (pct < 3) return 'none';
  if (pct < 12) return 'low';
  if (pct < 30) return 'medium';
  return 'high';
}

/**
 * Measures the photo in the browser: heat-map of brown/yellow lesions, affected-area %, sharpness/lighting,
 * and whether it looks like a plant at all. It does NOT name diseases – that is the AI's job (see aiScan.ts).
 * `knownDiseaseId` is only for reference photos whose diagnosis is already known (the built-in sample).
 */
export async function analyzeCropImage(src: string, crop: CropId, part: Scan['part'], knownDiseaseId?: string): Promise<AnalysisResult> {
  const img = await loadImage(src);
  const { c, ctx, w, h } = toCanvas(img, 512);
  const { data } = ctx.getImageData(0, 0, w, h);

  const lesion = new Float32Array(w * h);
  const gray = new Float32Array(w * h);
  let leafPx = 0;
  let lesionPx = 0;
  let brightSum = 0;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max === 0 ? 0 : (max - min) / max;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[p] = lum;
    brightSum += lum;

    const isGreen = g > r * 1.05 && g > b * 1.1 && sat > 0.18 && lum > 0.12;
    const isBrown = r >= g * 0.92 && r > b * 1.25 && sat > 0.2 && lum > 0.08 && lum < 0.75;
    const isYellow = r > 0.55 && g > 0.5 && b < g * 0.6 && Math.abs(r - g) < 0.2;
    const isDarkLesion = lum < 0.25 && r > g * 0.95 && r > b && sat > 0.15;

    if (isGreen) leafPx++;
    if (isBrown || isDarkLesion) {
      lesion[p] = 1;
      lesionPx++;
    } else if (isYellow) {
      lesion[p] = 0.55;
      lesionPx += 0.55;
    }
  }

  // sharpness: variance of the Laplacian
  let lapSum = 0;
  let lapSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y += 2) {
    for (let x = 1; x < w - 1; x += 2) {
      const i = y * w + x;
      const l = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
      lapSum += l;
      lapSq += l * l;
      n++;
    }
  }
  const lapVar = lapSq / n - (lapSum / n) ** 2;
  const brightness = brightSum / (w * h);
  const quality: Scan['quality'] = lapVar > 0.0012 && brightness > 0.15 && brightness < 0.85 ? 'good' : lapVar > 0.0005 ? 'fair' : 'poor';

  const plantPx = leafPx + lesionPx;
  const affectedPct = plantPx > 0 ? Math.min(95, (lesionPx / plantPx) * 100) : 0;

  // heat-map overlay
  const heat = blur(lesion, w, h, Math.max(3, Math.round(Math.min(w, h) / 40)));
  let hmax = 0;
  for (const v of heat) hmax = Math.max(hmax, v);
  const out = ctx.createImageData(w, h);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    // sqrt spreads small lesions so their centres reach red; background stays cool blue/cyan
    const v = hmax > 0 ? Math.min(1, Math.sqrt(heat[p] / hmax) * 1.1) : 0;
    const [hr, hg, hb] = heatColor(0.2 + v * 0.68);
    const a = 0.45 + v * 0.4;
    const base = gray[p] * 255;
    out.data[i] = base * (1 - a) + hr * a;
    out.data[i + 1] = base * (1 - a) + hg * a;
    out.data[i + 2] = base * (1 - a) + hb * a;
    out.data[i + 3] = 255;
  }
  const hc = document.createElement('canvas');
  hc.width = w;
  hc.height = h;
  hc.getContext('2d')!.putImageData(out, 0, 0);

  // Plant check: a crop photo always has a fair share of green plant tissue.
  const greenShare = leafPx / (w * h);
  const isPlant = greenShare >= 0.04;

  // No guessing: a disease is only named when it is known (reference sample) – otherwise the AI must diagnose.
  const known = knownDiseaseId ? DISEASE_BY_ID[knownDiseaseId] : undefined;
  const severity = severityFromArea(affectedPct);

  return {
    demo: !known,
    isPlant,
    original: c.toDataURL('image/jpeg', 0.85),
    heatmap: hc.toDataURL('image/jpeg', 0.85),
    scan: {
      id: uid(),
      createdAt: new Date().toISOString(),
      crop,
      part,
      diseaseId: known?.id ?? 'unknown',
      status: !isPlant ? 'not_plant' : known ? (known.kind === 'healthy' ? 'healthy' : 'disease') : 'undiagnosed',
      confidence: 0,
      severity: !isPlant ? 'none' : known?.kind === 'healthy' ? 'none' : severity === 'none' ? 'low' : severity,
      affectedPct: isPlant ? Math.round(affectedPct) : 0,
      quality,
      thumb: makeThumb(img),
    },
  };
}

/* ------------------------------ pests ------------------------------ */

export interface PestCount {
  /** id from data/pests.ts, or "other:<name>" for pests outside EVO's library */
  pestId: string;
  label: string;
  count: number;
  confidence: number;
  scientific?: string;
  /** true when the AI estimated a dense colony instead of counting each insect */
  estimate?: boolean;
}

/** Extra details that only a real AI detection has. */
export interface PestAi {
  isPlant: boolean;
  photoOk: boolean;
  photoIssue: string;
  cropName: string;
  cropId?: CropId;
  severity: Severity;
  damageSigns: string[];
  beneficials: string[];
  cultural: string[];
  biological: string[];
  chemical?: { activeIngredient: string; dosage: string; phiDays: number; ppe: string };
  consultOfficer: boolean;
  summary: string;
  /** dead, parasitized pests (aphid "mummies") – a sign that natural enemies are working */
  parasitized: number;
  /** true when the server re-checked a crowded photo in zoomed-in parts */
  closeUp: boolean;
}

export interface PestResult {
  detections: Detection[];
  counts: PestCount[];
  total: number;
  /** leaves visible in the photo, used for pests per leaf */
  leaves: number;
  /** true for the built-in sample photo (example numbers, not a real detection) */
  demo: boolean;
  ai?: PestAi;
}

export const SAMPLE_PEST_RESULT: PestResult = {
  demo: true,
  leaves: 1,
  detections: [
    { pestId: 'aphid', label: 'Aphid', confidence: 0.96, box: [0.27, 0.35, 0.17, 0.2] },
    { pestId: 'whitefly', label: 'Whitefly', confidence: 0.92, box: [0.48, 0.5, 0.15, 0.18] },
    { pestId: 'aphid', label: 'Aphid', confidence: 0.88, box: [0.15, 0.66, 0.1, 0.1] },
    { pestId: 'whitefly', label: 'Whitefly', confidence: 0.84, box: [0.64, 0.26, 0.1, 0.13] },
  ],
  counts: [
    { pestId: 'aphid', label: 'Aphids', count: 18, confidence: 0.96 },
    { pestId: 'whitefly', label: 'Whiteflies', count: 12, confidence: 0.92 },
  ],
  total: 30,
};

export function infestationLevel(perLeaf: number, threshold: number) {
  const ratio = perLeaf / threshold;
  const level: Severity = ratio < 0.5 ? 'low' : ratio < 2 ? 'medium' : 'high';
  return { ratio, level };
}

/* --------------------------- spray calculator --------------------------- */

export const ACRE_IN_HA = 0.404686;

export function sprayMix(areaAcres: number, dosePerLitre: number, waterPerAcre = 400) {
  const water = areaAcres * waterPerAcre;
  return { waterL: water, product: water * dosePerLitre };
}
