import type { Expense, Field, HealthPoint, RiskAlert, Scan, Task, Weather } from '@/types';

// Sample farm used in demo mode. Dates are relative to "now" so the demo always looks current.
const DAY = 86_400_000;
const now = new Date();
const atDays = (d: number, hour = 9, min = 0) => {
  const t = new Date(now.getTime() + d * DAY);
  t.setHours(hour, min, 0, 0);
  return t.toISOString();
};
const dateOnly = (d: number) => atDays(d).slice(0, 10);

/** Smooth, deterministic health curve for demo charts. */
function history(start: number, end: number, bumpAt: number, bumpSize: number): HealthPoint[] {
  const pts: HealthPoint[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const bump = Math.exp(-(((t - bumpAt) * 6) ** 2)) * bumpSize;
    const health = Math.round(start + (end - start) * t - bump);
    pts.push({ date: dateOnly(-90 + i * 7.5), health, severity: Math.max(0, Math.round(100 - health - 4)) });
  }
  return pts;
}

export const USER = {
  name: 'Kalhara Chamod',
  firstName: 'Kalhara',
  role: 'Farm Owner',
  initials: 'KC',
  location: 'Kurunegala, Sri Lanka',
  coords: [7.4684, 80.3086] as [number, number],
};

export const FIELDS: Field[] = [
  {
    id: 'f01',
    code: 'F01',
    crop: 'paddy',
    variety: 'Bg 358',
    area: 2.5,
    plantedOn: dateOnly(-28),
    stage: 'Tillering (Vegetative)',
    stageShort: 'Vegetative',
    stageAge: 'Day 28',
    health: 92,
    status: 'monitoring',
    soil: 'Clay loam (pH 6.2)',
    irrigation: 'Canal (flood irrigation)',
    polygon: [
      [7.46925, 80.30758],
      [7.4693, 80.30866],
      [7.46832, 80.30872],
      [7.46826, 80.30762],
    ],
    history: history(72, 92, 0.45, 8),
  },
  {
    id: 'f02',
    code: 'F02',
    crop: 'tomato',
    variety: 'Thilina',
    area: 1.2,
    plantedOn: dateOnly(-45),
    stage: 'Flowering',
    stageShort: 'Flowering',
    stageAge: 'Day 45',
    health: 76,
    status: 'medium-risk',
    soil: 'Sandy loam (pH 6.4)',
    irrigation: 'Drip (every 2 days)',
    polygon: [
      [7.46934, 80.3088],
      [7.4693, 80.3095],
      [7.46868, 80.30946],
      [7.46872, 80.30882],
    ],
    history: history(88, 76, 0.85, 6),
  },
  {
    id: 'f03',
    code: 'F03',
    crop: 'chili',
    variety: 'MI 2',
    area: 0.92,
    plantedOn: dateOnly(-72),
    stage: 'Fruiting',
    stageShort: 'Fruiting',
    stageAge: 'Day 72',
    health: 88,
    status: 'medium-risk',
    soil: 'Reddish brown earth (pH 6.6)',
    irrigation: 'Drip (every 3 days)',
    polygon: [
      [7.46818, 80.3076],
      [7.4682, 80.30822],
      [7.46762, 80.30818],
      [7.46765, 80.30758],
    ],
    history: history(80, 88, 0.5, 5),
  },
  {
    id: 'f04',
    code: 'F04',
    crop: 'banana',
    variety: 'Ambul',
    area: 3.2,
    plantedOn: dateOnly(-120),
    stage: 'Grand growth (Month 4)',
    stageShort: 'Grand Growth',
    stageAge: 'Month 4',
    health: 95,
    status: 'healthy',
    soil: 'Loam (pH 6.5)',
    irrigation: 'Sprinkler (weekly)',
    polygon: [
      [7.4682, 80.30836],
      [7.46815, 80.30966],
      [7.46738, 80.3096],
      [7.46742, 80.30834],
    ],
    history: history(85, 95, 0.3, 3),
  },
];

export const FIELD_BY_ID = Object.fromEntries(FIELDS.map((f) => [f.id, f])) as Record<string, Field>;

export const INITIAL_TASKS: Task[] = [
  { id: 't1', title: 'Spray treatment (Tomato – Early Blight)', fieldId: 'f02', due: atDays(0, 17), done: false, priority: 'high', kind: 'spray' },
  { id: 't2', title: 'Apply top dressing (Urea)', fieldId: 'f01', due: atDays(0, 8), done: false, priority: 'high', kind: 'fertilizer' },
  { id: 't3', title: 'Irrigation check', fieldId: 'f02', due: atDays(1, 6), done: false, priority: 'medium', kind: 'irrigation' },
  { id: 't4', title: 'Pest monitoring (Aphids & whitefly)', fieldId: 'f03', due: atDays(2, 7, 30), done: false, priority: 'medium', kind: 'monitoring' },
  { id: 't5', title: 'Weeding', fieldId: 'f04', due: atDays(3, 7, 30), done: false, priority: 'low', kind: 'weeding' },
  { id: 't6', title: 'Apply fertilizer (NPK 15-15-15)', fieldId: 'f03', due: atDays(4, 8), done: false, priority: 'medium', kind: 'fertilizer' },
];

export const INITIAL_SCANS: Scan[] = [
  { id: 's1', createdAt: atDays(0, 10, 18), crop: 'tomato', fieldId: 'f02', part: 'leaf', diseaseId: 'tomato-early-blight', confidence: 0.94, severity: 'medium', affectedPct: 28, quality: 'good', thumb: '' },
  { id: 's2', createdAt: atDays(-1, 16, 32), crop: 'paddy', fieldId: 'f01', part: 'leaf', diseaseId: 'paddy-leaf-blast', confidence: 0.92, severity: 'high', affectedPct: 32, quality: 'good', thumb: '' },
  { id: 's6', createdAt: atDays(-4, 15, 47), crop: 'chili', fieldId: 'f03', part: 'leaf', diseaseId: 'chili-leaf-curl', confidence: 0.91, severity: 'high', affectedPct: 56, quality: 'good', thumb: '' },
  { id: 's3', createdAt: atDays(-3, 9, 21), crop: 'chili', fieldId: 'f03', part: 'leaf', diseaseId: 'chili-leaf-spot', confidence: 0.96, severity: 'low', affectedPct: 9, quality: 'good', thumb: '' },
  { id: 's4', createdAt: atDays(-7, 16, 20), crop: 'tomato', fieldId: 'f02', part: 'leaf', diseaseId: 'tomato-healthy', confidence: 0.98, severity: 'none', affectedPct: 0, quality: 'good', thumb: '' },
  { id: 's5', createdAt: atDays(-9, 11, 6), crop: 'banana', fieldId: 'f04', part: 'leaf', diseaseId: 'banana-sigatoka', confidence: 0.9, severity: 'medium', affectedPct: 36, quality: 'fair', thumb: '' },
];

export const EXPENSES: Expense[] = [
  { id: 'e1', date: dateOnly(-13), category: 'Fertilizer', note: 'Urea – top dressing', amount: 24000, fieldId: 'f01' },
  { id: 'e2', date: dateOnly(-32), category: 'Labour', note: 'Weeding', amount: 12000, fieldId: 'f01' },
  { id: 'e3', date: dateOnly(-50), category: 'Pesticide', note: 'Registered fungicide', amount: 18500, fieldId: 'f02' },
  { id: 'e4', date: dateOnly(-60), category: 'Fertilizer', note: 'NPK basal', amount: 76500 },
  { id: 'e5', date: dateOnly(-65), category: 'Pesticide', note: 'Neem + bio-fungicide', amount: 33250 },
  { id: 'e6', date: dateOnly(-70), category: 'Labour', note: 'Land preparation', amount: 45000 },
  { id: 'e7', date: dateOnly(-75), category: 'Irrigation', note: 'Drip lines & pump fuel', amount: 34500 },
  { id: 'e8', date: dateOnly(-80), category: 'Other', note: 'Seeds, transport', amount: 43000 },
];

export const YIELD = [
  { crop: 'paddy' as const, kg: 2800 },
  { crop: 'tomato' as const, kg: 780 },
  { crop: 'chili' as const, kg: 340 },
  { crop: 'banana' as const, kg: 700 },
];
export const LAST_SEASON = { expense: 313_100, yieldKg: 4100 };
export const PRICE_PER_KG: Record<string, number> = { paddy: 120, tomato: 180, chili: 650, banana: 140 };

export const WEATHER: Weather = {
  location: 'Kurunegala',
  tempC: 29,
  condition: 'Partly Cloudy',
  humidity: 78,
  windKmh: 12,
  rainChance: 20,
  forecast: [
    { day: 'Today', high: 31, low: 24, rain: 20 },
    { day: 'Tomorrow', high: 30, low: 24, rain: 60 },
    { day: 'In 2 days', high: 30, low: 25, rain: 45 },
  ],
};

export const ALERTS: RiskAlert[] = [
  { id: 'a1', level: 'high', title: 'High Blast Risk', crop: 'paddy', fieldId: 'f01', message: 'High humidity (≥80%) for the next 3 days. Blast risk is high — monitor and take preventive action.' },
  { id: 'a2', level: 'medium', title: 'Early Blight Risk', crop: 'tomato', fieldId: 'f02', message: 'Warm & humid conditions favour Early Blight. Inspect leaves and apply preventive control.' },
];

export const IRRIGATION = [
  { fieldId: 'f01', dates: [atDays(-1), atDays(2)], method: 'Canal + Drip' },
  { fieldId: 'f02', dates: [atDays(-2), atDays(0)], method: 'Drip' },
  { fieldId: 'f03', dates: [atDays(-1), atDays(3)], method: 'Drip' },
  { fieldId: 'f04', dates: [atDays(1), atDays(4)], method: 'Sprinkler' },
];

export const WEATHER_UPDATED = atDays(0, 10, 20);