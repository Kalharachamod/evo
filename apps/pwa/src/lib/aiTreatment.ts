import { API_URL } from '@/lib/analysis';
import { ScanError } from '@/lib/aiScan';
import { PEST_BY_ID } from '@/data/pests';
import { useAppStore } from '@/store/useAppStore';
import type { Lang, OrganicOption, PestDecision, PestPlan, PestScanRecord, PestTreatment } from '@/types';

/** Numbers for one pest of a scan: per leaf, ET and how far over it is. */
export function pestNumbers(record: PestScanRecord, c: PestScanRecord['counts'][number]) {
  const pest = PEST_BY_ID[c.pestId];
  const perLeaf = c.count / Math.max(1, record.leaves);
  const et = pest?.thresholdPerLeaf ?? null;
  return { pest, perLeaf, et, ratio: et ? perLeaf / et : null };
}

interface ServerPlan {
  name: string;
  known_id: string;
  analysis: string;
  decision: PestDecision;
  decision_reason: string;
  cultural: string[];
  biological: string[];
  organic: { name: string; recipe: string; how_to_use: string; where_to_get: string }[];
  chemical_active_ingredient: string;
  chemical_dosage: string;
  chemical_dose_per_litre: number;
  chemical_unit: 'ml' | 'g';
  chemical_phi_days: number;
  chemical_moa_group: string;
  chemical_interval: string;
  recheck_days: number;
  watch_for: string[];
}

/** Ask the AI backend for a separate IPM plan for each pest in a saved pest scan. */
export async function aiPestTreatment(record: PestScanRecord, lang: Lang, country: string): Promise<PestTreatment> {
  if (!API_URL) throw new ScanError('AI server not configured');
  const body = {
    crop: record.cropName,
    country,
    organic_only: useAppStore.getState().organicOnly,
    lang,
    leaves: record.leaves,
    pests: record.counts.slice(0, 8).map((c) => {
      const n = pestNumbers(record, c);
      return {
        name: c.label,
        scientific: c.scientific ?? n.pest?.scientific ?? '',
        known_id: n.pest ? c.pestId : 'none',
        count: c.count,
        estimate: !!c.estimate,
        confidence: c.confidence ?? 0,
        per_leaf: n.perLeaf,
        et_per_leaf: n.et,
      };
    }),
    beneficials: record.beneficials ?? [],
    parasitized: record.parasitized ?? 0,
    damage_signs: record.damage ?? [],
  };
  let res: Response;
  try {
    res = await fetch(`${API_URL}/treatment/pests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new ScanError("Can't reach EVO's AI server.");
  }
  if (!res.ok) {
    let detail = 'The AI could not make a plan.';
    try {
      detail = ((await res.json()) as { detail?: string }).detail ?? detail;
    } catch {
      /* keep default */
    }
    throw new ScanError(detail);
  }
  const d = (await res.json()) as { plans: ServerPlan[]; organic_standard: string; priority: string[]; combined: string[]; ppe: string; consult_officer: boolean; summary: string };
  const plans: PestPlan[] = record.counts.slice(0, 8).map((c, i) => {
    const p = d.plans.find((x) => x.name.toLowerCase() === c.label.toLowerCase()) ?? d.plans[i];
    if (!p) return libraryPlan(record, c);
    const organic: OrganicOption[] = (p.organic ?? []).map((o) => ({ name: o.name, recipe: o.recipe, howToUse: o.how_to_use, whereToGet: o.where_to_get }));
    return {
      pestId: c.pestId,
      name: c.label,
      analysis: p.analysis,
      decision: p.decision,
      reason: p.decision_reason,
      cultural: p.cultural,
      biological: p.biological,
      organic,
      chemical:
        p.decision === 'chemical' && p.chemical_active_ingredient.trim()
          ? {
              activeIngredient: p.chemical_active_ingredient,
              formulation: '',
              dosageText: p.chemical_dosage,
              dosageMlPerLitre: p.chemical_dose_per_litre,
              unit: p.chemical_unit,
              phiDays: p.chemical_phi_days,
              moaGroup: p.chemical_moa_group,
              sprayInterval: p.chemical_interval || undefined,
            }
          : undefined,
      recheckDays: p.recheck_days,
      watchFor: p.watch_for,
    };
  });
  return { plans, country, organic: useAppStore.getState().organicOnly, organicStandard: d.organic_standard, priority: d.priority, combined: d.combined, ppe: d.ppe, consultOfficer: d.consult_officer, summary: d.summary, source: 'ai' };
}

/** EVO's built-in guide for one pest, used when the AI can't be reached. */
function libraryPlan(record: PestScanRecord, c: PestScanRecord['counts'][number]): PestPlan {
  const { pest, perLeaf, et, ratio } = pestNumbers(record, c);
  const helpers = (record.beneficials?.length ?? 0) > 0 || (record.parasitized ?? 0) > 0;
  const decision: PestDecision = ratio === null ? 'ipm' : ratio >= 1 && !helpers ? 'chemical' : ratio >= 0.5 ? 'ipm' : 'monitor';
  const perLeafText = `${perLeaf.toFixed(1)} per leaf`;
  return {
    pestId: c.pestId,
    name: c.label,
    analysis: pest
      ? `${pest.description} Found ${perLeafText}; the action level (ET) is ${et} per leaf.`
      : `${c.label} is not in EVO's built-in guide. Ask EVO or your Agriculture Instructor for advice on this pest.`,
    decision,
    reason:
      decision === 'chemical'
        ? 'Above the action level (ET) and no natural enemies seen.'
        : decision === 'ipm'
          ? helpers && ratio !== null && ratio >= 1
            ? 'Above the action level, but natural enemies are working – use IPM first and protect them.'
            : 'Pests are building up – start cultural and biological control now.'
          : 'Below the action level – no spray needed. Keep checking.',
    cultural: pest?.ipm ?? ['Remove heavily infested leaves or shoots.', 'Keep the field free of weeds.'],
    biological: pest
      ? [`Protect natural enemies: ${pest.enemies.map((e) => e.name.toLowerCase()).join(', ')}.`, 'Neem-based spray (azadirachtin) as a first option.']
      : ['Neem-based spray (azadirachtin) as a first option.'],
    organic: GENERAL_ORGANIC,
    chemical: decision === 'chemical' ? pest?.chemical : undefined,
    recheckDays: pest && ['aphid', 'mites', 'thrips'].includes(pest.id) ? 3 : 7,
    watchFor: pest ? [pest.damage] : [],
  };
}

/** Simple organic options accepted almost everywhere (used when the AI can't make a country-specific list). */
const GENERAL_ORGANIC: OrganicOption[] = [
  { name: 'Neem seed kernel extract', recipe: 'Crush 50 g of dry neem seeds, soak overnight in 1 litre of water, strain.', howToUse: 'Spray on both sides of the leaves in the evening, every 5–7 days.', whereToGet: 'Neem trees nearby, or neem products from an agro shop.' },
  { name: 'Soap water spray', recipe: '10 ml of mild liquid soap (no detergent or bleach) in 1 litre of water.', howToUse: 'Spray directly on soft-bodied pests (aphids, whitefly nymphs, mites). Test on a few leaves first.', whereToGet: 'Local shop.' },
  { name: 'Garlic–chilli spray', recipe: 'Blend 50 g garlic and 50 g hot chillies with 1 litre of water, soak overnight, strain.', howToUse: 'Spray once a week as a repellent. Wear gloves and keep away from eyes.', whereToGet: 'Own garden or local market.' },
];

export function libraryTreatment(record: PestScanRecord, country: string): PestTreatment {
  const plans = record.counts.slice(0, 8).map((c) => libraryPlan(record, c));
  const order = { chemical: 0, ipm: 1, monitor: 2 } as const;
  return {
    plans,
    country,
    organic: useAppStore.getState().organicOnly,
    organicStandard: '',
    priority: [...plans].sort((a, b) => order[a.decision] - order[b.decision]).map((p) => p.name),
    combined: plans.length > 1 ? ['One neem spray can cover several sap-sucking pests at once.', 'Do not mix different pesticides in one tank.'] : [],
    ppe: plans.some((p) => p.chemical) ? 'Gloves, face mask, goggles, long sleeves and boots.' : '',
    consultOfficer: plans.some((p) => !PEST_BY_ID[p.pestId]),
    summary: '',
    source: 'library',
  };
}
