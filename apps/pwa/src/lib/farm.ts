import { useMemo } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { CROPS } from '@/data/crops';
import type { CropId, Field, FarmField, FieldStatus, RiskAlert, Scan, WeatherInfo } from '@/types';

const DAY = 86_400_000;

/** Growth stages per crop: [stage name, short name, last day of the stage]. Typical Sri Lankan durations. */
const STAGES: Record<CropId, [string, string, number][]> = {
  paddy: [['Seedling', 'Seedling', 20], ['Tillering (Vegetative)', 'Vegetative', 45], ['Panicle initiation', 'Panicle Init.', 65], ['Flowering', 'Flowering', 85], ['Grain filling & ripening', 'Ripening', 110], ['Ready to harvest', 'Harvest', Infinity]],
  tomato: [['Establishment', 'Establishment', 20], ['Vegetative', 'Vegetative', 40], ['Flowering', 'Flowering', 60], ['Fruiting', 'Fruiting', 90], ['Harvesting', 'Harvesting', Infinity]],
  chili: [['Establishment', 'Establishment', 25], ['Vegetative', 'Vegetative', 50], ['Flowering', 'Flowering', 70], ['Fruiting', 'Fruiting', 120], ['Harvesting', 'Harvesting', Infinity]],
  banana: [['Establishment', 'Establishment', 90], ['Grand growth (Vegetative)', 'Grand Growth', 210], ['Shooting / flowering', 'Shooting', 270], ['Bunch filling', 'Bunch Filling', 360], ['Harvest', 'Harvest', Infinity]],
  potato: [['Sprouting', 'Sprouting', 20], ['Vegetative', 'Vegetative', 40], ['Tuber initiation', 'Tuber Init.', 60], ['Tuber bulking', 'Bulking', 90], ['Maturity', 'Maturity', Infinity]],
  brinjal: [['Establishment', 'Establishment', 25], ['Vegetative', 'Vegetative', 50], ['Flowering', 'Flowering', 70], ['Fruiting & harvesting', 'Fruiting', Infinity]],
  beans: [['Emergence', 'Emergence', 15], ['Vegetative', 'Vegetative', 35], ['Flowering', 'Flowering', 50], ['Pod filling & harvest', 'Pod Filling', Infinity]],
  maize: [['Emergence', 'Emergence', 20], ['Vegetative', 'Vegetative', 45], ['Tasseling & silking', 'Tasseling', 60], ['Grain filling', 'Grain Filling', 90], ['Maturity', 'Maturity', Infinity]],
};

export function growthStage(crop: CropId, plantedOn: string, now = new Date()) {
  const days = Math.floor((now.getTime() - new Date(plantedOn).getTime()) / DAY);
  if (days < 0) return { stage: 'Not planted yet', stageShort: 'Planned', stageAge: `in ${-days} days` };
  const [stage, stageShort] = STAGES[crop].find(([, , end]) => days <= end) ?? STAGES[crop][STAGES[crop].length - 1];
  const stageAge = crop === 'banana' ? `Month ${Math.floor(days / 30) + 1}` : `Day ${days}`;
  return { stage, stageShort, stageAge };
}

const STATUS_BY_SEVERITY: Record<Scan['severity'], FieldStatus> = { none: 'healthy', low: 'healthy', medium: 'medium-risk', high: 'attention' };

/** A square boundary of the field's real area around its point (until boundaries can be drawn on the map). */
function square(lat: number, lng: number, acres: number): [number, number][] {
  const side = Math.sqrt(Math.max(acres, 0.01) * 4046.86); // metres
  const dLat = side / 2 / 111_320;
  const dLng = side / 2 / (111_320 * Math.cos((lat * Math.PI) / 180));
  return [[lat + dLat, lng - dLng], [lat + dLat, lng + dLng], [lat - dLat, lng + dLng], [lat - dLat, lng - dLng]];
}

/** The full field record shown in the app, worked out from what the farmer entered and their own scans. */
export function toField(f: FarmField, scans: Scan[], farm: [number, number] | undefined, index: number): Field {
  const own = scans.filter((s) => s.fieldId === f.id && s.status !== 'not_plant').sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const last = own[own.length - 1];
  const health = last ? Math.max(0, 100 - (last.severity === 'none' ? 0 : last.affectedPct)) : null;
  // fields without their own location are spread around the farm point so they don't overlap
  const [lat, lng] = f.lat != null && f.lng != null ? [f.lat, f.lng] : farm ? [farm[0] + (index % 3) * 0.0012, farm[1] + Math.floor(index / 3) * 0.0012] : [7.87, 80.77];
  return {
    ...growthStage(f.crop, f.plantedOn),
    id: f.id,
    code: f.code,
    crop: f.crop,
    variety: f.variety || '—',
    area: f.area,
    plantedOn: f.plantedOn,
    soil: f.soil || '—',
    irrigation: f.irrigation || '—',
    health,
    status: last ? STATUS_BY_SEVERITY[last.severity] : 'monitoring',
    polygon: square(lat, lng, f.area),
    approximate: f.lat == null,
    history: own.map((s) => ({ date: s.createdAt.slice(0, 10), health: Math.max(0, 100 - (s.severity === 'none' ? 0 : s.affectedPct)), severity: s.affectedPct })),
  };
}

function build(state: ReturnType<typeof useAppStore.getState>) {
  return state.fields.map((f, i) => toField(f, state.scans, state.profile?.coords, i));
}

/** The farmer's fields (React hook). */
export function useFields(): Field[] {
  const fields = useAppStore((s) => s.fields);
  const scans = useAppStore((s) => s.scans);
  const coords = useAppStore((s) => s.profile?.coords);
  return useMemo(() => fields.map((f, i) => toField(f, scans, coords, i)), [fields, scans, coords]);
}

/** The farmer's fields, outside React (e.g. for the assistant). */
export const getFields = () => build(useAppStore.getState());

export const fieldOf = (fields: Field[], id?: string) => (id ? fields.find((f) => f.id === id) : undefined);

/** Average health of the fields that have been scanned, weighted by area. null when nothing is scanned yet. */
export function farmHealth(fields: Field[]) {
  const scanned = fields.filter((f) => f.health != null);
  const area = scanned.reduce((a, f) => a + f.area, 0);
  return area ? Math.round(scanned.reduce((a, f) => a + (f.health ?? 0) * f.area, 0) / area) : null;
}

/** Next free field code (F01, F02 …). */
export function nextCode(fields: { code: string }[]) {
  const used = new Set(fields.map((f) => f.code));
  for (let i = 1; ; i++) {
    const code = `F${String(i).padStart(2, '0')}`;
    if (!used.has(code)) return code;
  }
}

/**
 * Disease and pest risk from the real forecast and the farmer's own crops.
 * Simple, explainable rules: long wet/humid spells favour fungal diseases; hot dry spells favour mites and thrips.
 */
export function riskAlerts(fields: Field[], w: WeatherInfo | null): RiskAlert[] {
  if (!w || !fields.length) return [];
  const next = w.daily.slice(0, 3);
  const maxHum = Math.max(...next.map((d) => d.humidityMax));
  const wetDays = next.filter((d) => d.rain >= 60 || d.humidityMax >= 90).length;
  const wet = maxHum >= 85 && wetDays >= 2;
  const veryWet = maxHum >= 90 && wetDays >= 3;
  const hotDry = next.filter((d) => d.high >= 32 && d.rain < 30).length >= 2;
  const why = wet ? `Humidity up to ${maxHum}% and rain likely on ${wetDays} of the next 3 days.` : `Hot (up to ${Math.max(...next.map((d) => d.high))}°C) and dry for the next days.`;

  const RULES: Partial<Record<CropId, { wet?: [string, string]; dry?: [string, string] }>> = {
    paddy: { wet: ['Blast Risk', 'Check leaves for diamond-shaped spots; avoid extra nitrogen.'] },
    tomato: { wet: ['Blight Risk', 'Inspect lower leaves for spots; keep leaves dry and remove infected ones.'], dry: ['Whitefly & Mite Risk', 'Check leaf undersides; use yellow sticky traps.'] },
    chili: { wet: ['Anthracnose & Leaf Spot Risk', 'Check fruits and leaves for dark sunken spots.'], dry: ['Thrips & Mite Risk', 'Check young leaves for curling; use blue sticky traps.'] },
    potato: { wet: ['Late Blight Risk', 'Late blight spreads fast in wet weather; inspect every day.'] },
    banana: { wet: ['Sigatoka Leaf Spot Risk', 'Remove badly spotted leaves; keep good drainage.'] },
    brinjal: { wet: ['Phomopsis Blight Risk', 'Check fruits and leaves for brown spots.'], dry: ['Mite Risk', 'Check leaf undersides for tiny mites and webbing.'] },
    beans: { wet: ['Rust & Anthracnose Risk', 'Look for rusty spots under leaves.'], dry: ['Aphid Risk', 'Check young shoots for aphid colonies.'] },
    maize: { wet: ['Leaf Blight Risk', 'Look for long grey-brown lesions on leaves.'], dry: ['Fall Armyworm Risk', 'Check whorls for ragged holes and frass.'] },
  };

  const out: RiskAlert[] = [];
  const seen = new Set<CropId>();
  for (const f of fields) {
    if (seen.has(f.crop)) continue;
    seen.add(f.crop);
    const r = RULES[f.crop];
    const hit = wet && r?.wet ? r.wet : hotDry && r?.dry ? r.dry : null;
    if (!hit) continue;
    out.push({
      id: `risk-${f.crop}`,
      level: wet ? (veryWet ? 'high' : 'medium') : 'medium',
      title: hit[0],
      crop: f.crop,
      fieldId: f.id,
      message: `${why} — ${hit[1]}`,
    });
  }
  return out.sort((a, b) => (a.level === b.level ? 0 : a.level === 'high' ? -1 : 1));
}

/** Alerts for the farmer's fields from the saved forecast (React hook). */
export function useRiskAlerts() {
  const fields = useFields();
  const weather = useAppStore((s) => s.weather);
  return useMemo(() => riskAlerts(fields, weather), [fields, weather]);
}

export const cropName = (c: CropId) => CROPS[c].name.split(' ')[0];

/** Currency for money shown in the app, from the farmer's country. */
const CURRENCY: Record<string, string> = {
  'Sri Lanka': 'LKR', India: 'INR', Bangladesh: 'BDT', Pakistan: 'PKR', Nepal: 'NPR', Maldives: 'MVR', Thailand: 'THB', Vietnam: 'VND',
  Indonesia: 'IDR', Malaysia: 'MYR', Philippines: 'PHP', China: 'CNY', Japan: 'JPY', Australia: 'AUD', 'New Zealand': 'NZD', Kenya: 'KES',
  Nigeria: 'NGN', Ghana: 'GHS', Ethiopia: 'ETB', Tanzania: 'TZS', Uganda: 'UGX', 'South Africa': 'ZAR', Egypt: 'EGP', 'United Arab Emirates': 'AED',
  'United Kingdom': 'GBP', Germany: 'EUR', France: 'EUR', Italy: 'EUR', Spain: 'EUR', 'United States': 'USD', Canada: 'CAD', Mexico: 'MXN',
  Brazil: 'BRL', Argentina: 'ARS',
};
export const useCurrency = () => CURRENCY[useAppStore((s) => s.profile?.country ?? 'Sri Lanka')] ?? 'USD';
