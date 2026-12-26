import { farmerRules } from '@/lib/farmer';
import { API_URL } from '@/lib/analysis';
import type { CropId, Lang, Scan } from '@/types';
import { CROPS } from '@/data/crops';

/** Raw result from the backend's POST /scan (services/api/scan.py). */
interface ServerScan {
  is_plant: boolean;
  photo_ok: boolean;
  photo_issue: string;
  crop: string;
  crop_id: string;
  plant_part: string;
  status: NonNullable<Scan['status']>;
  problem_name: string;
  scientific_name: string;
  known_id: string;
  confidence: number;
  severity: Scan['severity'];
  affected_percent: number;
  description: string;
  signs: string[];
  cultural: string[];
  biological: string[];
  chemical_active_ingredient: string;
  chemical_dosage: string;
  chemical_phi_days: number;
  ppe: string;
  consult_officer: boolean;
  other_possibilities: string[];
  summary: string;
}

export class ScanError extends Error {
  /** true when the photo itself is the problem (too small, unreadable) and the farmer should take a new one */
  retake: boolean;
  constructor(message: string, retake = false) {
    super(message);
    this.retake = retake;
  }
}

/** Ask the AI backend to diagnose a photo. Returns the fields to merge into a Scan. */
export async function aiDiagnose(image: string, cropHint: CropId, lang: Lang): Promise<Partial<Scan>> {
  if (!API_URL) throw new ScanError('AI server not configured');
  let res: Response;
  try {
    res = await fetch(`${API_URL}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image, crop_hint: CROPS[cropHint].name, lang, ...farmerRules() }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch {
    throw new ScanError("Can't reach EVO's AI server. Showing the offline measurement only.");
  }
  if (!res.ok) {
    let detail = 'The AI could not analyse this photo.';
    try {
      detail = ((await res.json()) as { detail?: string }).detail ?? detail;
    } catch {
      /* keep default */
    }
    throw new ScanError(detail, res.status === 422);
  }
  const d = (await res.json()) as ServerScan;
  const crop = (d.crop_id in CROPS ? d.crop_id : cropHint) as CropId;
  const healthy = d.status === 'healthy';
  return {
    crop,
    diseaseId: d.known_id !== 'none' ? d.known_id : 'unknown',
    name: d.status === 'not_plant' ? undefined : healthy ? 'Healthy' : d.problem_name || 'Unclear problem',
    status: d.status,
    confidence: d.confidence,
    severity: healthy ? 'none' : d.severity,
    affectedPct: d.affected_percent,
    ai: {
      cropName: d.crop,
      scientific: d.scientific_name,
      description: d.description,
      signs: d.signs,
      cultural: d.cultural,
      biological: d.biological,
      chemical: d.chemical_active_ingredient ? { activeIngredient: d.chemical_active_ingredient, dosage: d.chemical_dosage, phiDays: d.chemical_phi_days, ppe: d.ppe } : undefined,
      consultOfficer: d.consult_officer,
      alternatives: d.other_possibilities,
      photoIssue: d.photo_ok ? '' : d.photo_issue,
      summary: d.summary,
    },
  };
}
