export type CropId = 'paddy' | 'tomato' | 'chili' | 'banana' | 'potato' | 'brinjal' | 'beans' | 'maize';

export type Severity = 'none' | 'low' | 'medium' | 'high';

export type FieldStatus = 'healthy' | 'monitoring' | 'medium-risk' | 'attention';

export type LatLng = [number, number];

export interface HealthPoint {
  date: string; // ISO date
  health: number; // 0-100
  severity: number; // disease severity %, 0-100
}

export interface Field {
  id: string;
  code: string; // F01
  crop: CropId;
  variety: string;
  area: number; // acres
  plantedOn: string; // ISO date
  stage: string;
  stageShort: string;
  stageAge: string;
  /** from the latest scan of this field; null = not scanned yet */
  health: number | null;
  status: FieldStatus;
  soil: string;
  irrigation: string;
  polygon: LatLng[];
  /** true when the boundary is a square of the right size, not a mapped boundary */
  approximate?: boolean;
  history: HealthPoint[];
}

/** A field as the farmer entered it (stage, health and map shape are worked out from it). */
export interface FarmField {
  id: string;
  code: string;
  crop: CropId;
  variety: string;
  area: number; // acres
  plantedOn: string; // YYYY-MM-DD
  soil: string;
  irrigation: string;
  lat?: number;
  lng?: number;
}

export interface Harvest {
  id: string;
  date: string;
  crop: CropId;
  fieldId?: string;
  kg: number;
}

/** Real weather for the farm (Open-Meteo), saved so it also shows offline. */
export interface WeatherInfo {
  location: string;
  lat: number;
  lng: number;
  fetchedAt: string;
  tempC: number;
  condition: string;
  humidity: number;
  windKmh: number;
  daily: { date: string; high: number; low: number; rain: number; humidityMax: number }[];
}

export interface ChemicalControl {
  activeIngredient: string;
  formulation: string;
  dosageText: string;
  dosageMlPerLitre: number; // ml or g per litre of water
  unit: 'ml' | 'g';
  phiDays: number;
  moaGroup: string;
  sprayInterval?: string;
}

export interface Disease {
  id: string;
  crop: CropId;
  name: string;
  scientific: string;
  kind: 'fungal' | 'bacterial' | 'viral' | 'deficiency' | 'healthy';
  description: string;
  symptoms: string[];
  cultural: string[];
  biological: string[];
  chemical?: ChemicalControl;
}

export interface Pest {
  id: string;
  name: string;
  scientific: string;
  group: string; // e.g. Sap-sucking pest
  crops: CropId[];
  description: string;
  lifeCycle: string;
  damage: string;
  season: string;
  enemies: { name: string; emoji: string }[];
  thresholdPerLeaf: number; // economic threshold
  ipm: string[];
  chemical?: ChemicalControl;
}

/** A saved pest scan (no photo, to keep storage small). Feeds the pest history chart. */
export interface PestScanRecord {
  id: string;
  date: string;
  crop: CropId;
  cropName: string;
  leaves: number;
  counts: { pestId: string; label: string; count: number; scientific?: string; estimate?: boolean; confidence?: number }[];
  level: Severity;
  beneficials?: string[];
  parasitized?: number;
  damage?: string[];
  /** the per-pest treatment plan, saved once made so it also opens offline */
  plan?: PestTreatment;
}

export type PestDecision = 'monitor' | 'ipm' | 'chemical';

/** Treatment plan for one pest found in a pest scan. */
export interface PestPlan {
  pestId: string;
  name: string;
  analysis: string;
  decision: PestDecision;
  reason: string;
  cultural: string[];
  biological: string[];
  /** organic treatments allowed and available in the farmer's country */
  organic: OrganicOption[];
  chemical?: ChemicalControl;
  recheckDays: number;
  watchFor: string[];
}

export interface OrganicOption {
  name: string;
  recipe: string;
  howToUse: string;
  whereToGet: string;
}

export interface PestTreatment {
  plans: PestPlan[];
  /** the country the plan was made for */
  country: string;
  /** made for an organic-only farm */
  organic?: boolean;
  /** organic standard the organic options follow, e.g. "SLS 1324" */
  organicStandard: string;
  priority: string[];
  combined: string[];
  ppe: string;
  consultOfficer: boolean;
  summary: string;
  /** 'ai' = made by EVO AI for this scan; 'library' = EVO's built-in guide (AI not reachable) */
  source: 'ai' | 'library';
}

/** A pest photo taken while the AI couldn't be reached; checked automatically later. */
export interface PendingPestPhoto {
  id: string;
  date: string;
  crop: CropId;
  /** downscaled JPEG data URL */
  image: string;
}

export interface Detection {
  pestId: string;
  label: string;
  confidence: number;
  box: [number, number, number, number]; // x, y, w, h — relative 0..1
  /** a single-insect marker (from the close-up count) instead of a box; box[0], box[1] is its centre */
  point?: boolean;
}

export interface Scan {
  id: string;
  createdAt: string;
  crop: CropId;
  fieldId?: string;
  part: 'leaf' | 'stem' | 'fruit' | 'plant';
  diseaseId: string;
  confidence: number; // 0-1
  severity: Severity;
  affectedPct: number;
  quality: 'good' | 'fair' | 'poor';
  thumb: string; // small data URL or sample path
  /** set when the AI diagnosed the photo (diseaseId may then be 'unknown') */
  name?: string;
  status?: 'healthy' | 'disease' | 'pest' | 'deficiency' | 'abiotic' | 'uncertain' | 'not_plant' | 'undiagnosed';
  ai?: AiDiagnosis;
}

export interface AiDiagnosis {
  cropName: string;
  scientific: string;
  description: string;
  signs: string[];
  cultural: string[];
  biological: string[];
  chemical?: { activeIngredient: string; dosage: string; phiDays: number; ppe: string };
  consultOfficer: boolean;
  alternatives: string[];
  photoIssue: string;
  summary: string;
}

export interface Task {
  id: string;
  title: string;
  fieldId?: string;
  due: string; // ISO datetime
  done: boolean;
  priority: 'high' | 'medium' | 'low';
  kind: 'spray' | 'fertilizer' | 'weeding' | 'irrigation' | 'monitoring' | 'other';
}

export interface Expense {
  id: string;
  date: string;
  category: 'Fertilizer' | 'Pesticide' | 'Labour' | 'Irrigation' | 'Seeds' | 'Other';
  note: string;
  amount: number; // LKR
  fieldId?: string;
}

export interface Weather {
  location: string;
  tempC: number;
  condition: string;
  humidity: number;
  windKmh: number;
  rainChance: number;
  forecast: { day: string; high: number; low: number; rain: number }[];
}

export interface RiskAlert {
  id: string;
  level: 'high' | 'medium' | 'low';
  title: string;
  crop: CropId;
  fieldId?: string;
  message: string;
}

export type Lang = 'en' | 'si' | 'ta';

export interface ChatMessage {
  id: string;
  role: 'user' | 'evo';
  text: string;
  time: string;
  steps?: string[];
  note?: string;
  image?: string;
  sources?: { title: string; url: string }[];
  ai?: boolean;
}

/** The farmer's own details, entered at registration (kept on this phone). */
export interface FarmerProfile {
  name: string;
  phone: string;
  country: string;
  district: string;
  crops: CropId[];
  organicOnly: boolean;
  createdAt: string;
  /** farm location found from the district (for weather and the map) */
  coords?: [number, number];
}
