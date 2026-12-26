import { farmerRules } from '@/lib/farmer';
import { API_URL, infestationLevel, type PestCount, type PestResult } from '@/lib/analysis';
import { ScanError } from '@/lib/aiScan';
import { CROPS } from '@/data/crops';
import { PEST_BY_ID } from '@/data/pests';
import type { CropId, Detection, Lang, Pest, PestScanRecord, Severity } from '@/types';

/**
 * How bad is it? Each pest's count per leaf is compared with its economic threshold (ET);
 * the pest closest to (or furthest over) its ET decides the infestation level.
 * Pests outside EVO's library have no ET, so the AI's own severity is used for them.
 */
export function assessPests(result: PestResult | null) {
  const leaves = result?.leaves ?? 1;
  const ranked = (result?.counts ?? [])
    .map((c) => {
      const pest: Pest | undefined = PEST_BY_ID[c.pestId];
      const perLeaf = c.count / leaves;
      return { c, pest, perLeaf, ratio: pest ? perLeaf / pest.thresholdPerLeaf : null };
    })
    .sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1));
  const top = ranked[0];
  let level: Severity = 'none';
  let ratio: number | null = null;
  if (top?.pest) {
    const r = infestationLevel(top.perLeaf, top.pest.thresholdPerLeaf);
    ratio = r.ratio;
    level = r.level;
  } else if (top) {
    level = result?.ai?.severity && result.ai.severity !== 'none' ? result.ai.severity : 'low';
  }
  const aboveET = ratio !== null ? ratio >= 1 : level === 'high';
  return { top, level, ratio, aboveET };
}

/** true when the result can be saved to history (a plant photo that could be checked) */
export function isUsablePestResult(r: PestResult) {
  return !!r.ai && r.ai.isPlant && !(!r.ai.photoOk && r.counts.length === 0);
}

/** The small history record saved for a pest scan (no photo). */
export function pestRecord(r: PestResult, id: string, date: string, cropHint: CropId): PestScanRecord {
  return {
    id,
    date,
    crop: r.ai?.cropId ?? cropHint,
    cropName: r.ai?.cropName || CROPS[cropHint].name,
    leaves: r.leaves,
    counts: r.counts.map((c) => ({ pestId: c.pestId, label: c.label, count: c.count, scientific: c.scientific, estimate: c.estimate, confidence: c.confidence })),
    level: assessPests(r).level,
    beneficials: r.ai?.beneficials ?? [],
    parasitized: r.ai?.parasitized ?? 0,
    damage: r.ai?.damageSigns ?? [],
  };
}

/** Raw result from the backend's POST /pests (services/api/pests.py). */
interface ServerPests {
  is_plant: boolean;
  photo_ok: boolean;
  photo_issue: string;
  crop: string;
  crop_id: string;
  pests: {
    name: string;
    scientific_name: string;
    known_id: string;
    count: number;
    count_is_estimate: boolean;
    confidence: number;
    boxes: [number, number, number, number][]; // [ymin, xmin, ymax, xmax], 0-1000
    points?: [number, number][]; // [y, x], 0-1000 – one per insect (close-up count of crowded photos)
  }[];
  leaves_visible: number;
  severity: Severity;
  damage_signs: string[];
  beneficials: string[];
  cultural: string[];
  biological: string[];
  chemical_active_ingredient: string;
  chemical_dosage: string;
  chemical_phi_days: number;
  ppe: string;
  consult_officer: boolean;
  summary: string;
  parasitized_count?: number;
  close_up?: boolean;
}

/** Ask the AI backend to find, count and locate pests in a photo. */
export async function aiDetectPests(image: string, cropHint: CropId, lang: Lang): Promise<PestResult> {
  if (!API_URL) throw new ScanError('AI server not configured');
  let res: Response;
  try {
    res = await fetch(`${API_URL}/pests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image, crop_hint: CROPS[cropHint].name, lang, ...farmerRules() }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new ScanError("Can't reach EVO's AI server. Please check that it is running and try again.");
  }
  if (!res.ok) {
    let detail = 'The AI could not check this photo.';
    try {
      detail = ((await res.json()) as { detail?: string }).detail ?? detail;
    } catch {
      /* keep default */
    }
    throw new ScanError(detail, res.status === 422);
  }
  const d = (await res.json()) as ServerPests;

  // merge pests of the same kind and convert boxes to the app's [x, y, w, h] fractions
  const counts = new Map<string, PestCount>();
  const detections: Detection[] = [];
  for (const p of d.pests) {
    const pestId = p.known_id && p.known_id !== 'none' ? p.known_id : `other:${p.name.toLowerCase()}`;
    const prev = counts.get(pestId);
    counts.set(pestId, {
      pestId,
      label: prev?.label ?? p.name,
      scientific: prev?.scientific || p.scientific_name || undefined,
      count: (prev?.count ?? 0) + p.count,
      estimate: prev?.estimate || p.count_is_estimate,
      confidence: Math.max(prev?.confidence ?? 0, p.confidence),
    });
    for (const [y0, x0, y1, x1] of p.boxes) {
      detections.push({ pestId, label: p.name, confidence: p.confidence, box: [x0 / 1000, y0 / 1000, (x1 - x0) / 1000, (y1 - y0) / 1000] });
    }
    for (const [y, x] of p.points ?? []) {
      detections.push({ pestId, label: p.name, confidence: p.confidence, box: [x / 1000, y / 1000, 0, 0], point: true });
    }
  }
  const list = [...counts.values()].sort((a, b) => b.count - a.count);
  const chemical = d.chemical_active_ingredient.trim()
    ? { activeIngredient: d.chemical_active_ingredient, dosage: d.chemical_dosage, phiDays: d.chemical_phi_days, ppe: d.ppe }
    : undefined;

  return {
    demo: false,
    detections,
    counts: list,
    total: list.reduce((a, c) => a + c.count, 0),
    leaves: Math.max(1, d.leaves_visible),
    ai: {
      isPlant: d.is_plant,
      photoOk: d.photo_ok,
      photoIssue: d.photo_issue,
      cropName: d.crop,
      cropId: d.crop_id in CROPS ? (d.crop_id as CropId) : undefined,
      severity: d.severity,
      damageSigns: d.damage_signs,
      beneficials: d.beneficials,
      cultural: d.cultural,
      biological: d.biological,
      chemical,
      consultOfficer: d.consult_officer,
      summary: d.summary,
      parasitized: d.parasitized_count ?? 0,
      closeUp: !!d.close_up,
    },
  };
}
