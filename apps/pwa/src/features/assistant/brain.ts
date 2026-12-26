import type { ChatMessage, CropId, Lang, Scan, Task } from '@/types';
import { API_URL } from '@/lib/analysis';
import { DISEASE_BY_ID } from '@/data/diseases';
import { PEST_BY_ID } from '@/data/pests';
import { USER } from '@/data/farm';
import { fieldOf, getFields, riskAlerts } from '@/lib/farm';
import { CROPS } from '@/data/crops';
import { useAppStore } from '@/store/useAppStore';
import { dayDiff, formatWhen } from '@/lib/format';
import { scanTitle } from '@/lib/scanInfo';

export interface Reply {
  text: string;
  steps?: string[];
  note?: string;
  /** shorter text for text-to-speech */
  speech?: string;
  alert?: boolean;
  sources?: { title: string; url: string }[];
  /** true when the answer came from the AI backend (Gemini or Claude) */
  ai?: boolean;
}

export interface BrainContext {
  lang: Lang;
  tasks: Task[];
  history: ChatMessage[];
  addTask: (t: Omit<Task, 'id' | 'done'>) => Task;
  scans?: Scan[];
  /** crop photo as a data URL, sent to the AI for diagnosis */
  image?: string;
}

interface ServerAction {
  type: 'create_task';
  title: string;
  due_date: string;
  time: string;
  field_code?: string | null;
  kind: Task['kind'];
}

/** Compact snapshot of the farm that EVO uses to personalise answers. */
function farmSnapshot(ctx: BrainContext) {
  const now = new Date();
  const { profile, country, organicOnly, weather } = useAppStore.getState();
  const fields = getFields();
  return {
    today: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
    local_time: now.toTimeString().slice(0, 5),
    farmer: profile?.name ?? USER.name,
    location: profile ? `${profile.district}, ${profile.country}` : USER.location,
    country: profile?.country ?? country,
    organic_farm: profile?.organicOnly ?? organicOnly,
    crops_grown: (profile?.crops ?? []).map((c) => CROPS[c].name),
    weather_now: weather
      ? { place: weather.location, temp_c: weather.tempC, condition: weather.condition, humidity_pct: weather.humidity, wind_kmh: weather.windKmh, next_days: weather.daily.map((d) => ({ date: d.date, high_c: d.high, low_c: d.low, rain_chance_pct: d.rain, humidity_max_pct: d.humidityMax })) }
      : 'not available',
    fields: fields.map((f) => ({ code: f.code, crop: CROPS[f.crop].name, variety: f.variety, acres: f.area, planted_on: f.plantedOn, stage: `${f.stageShort} (${f.stageAge})`, health_pct: f.health ?? 'not scanned yet', status: f.status, soil: f.soil, irrigation: f.irrigation })),
    open_tasks: ctx.tasks.filter((t) => !t.done).map((t) => ({ title: t.title, due: t.due.slice(0, 16), field: fieldOf(fields, t.fieldId)?.code ?? null })),
    risk_alerts: riskAlerts(fields, weather).map((a) => ({ level: a.level, title: a.title, crop: CROPS[a.crop].name, message: a.message })),
    recent_scans: (ctx.scans ?? []).slice(0, 5).map((s) => ({ crop: CROPS[s.crop].name, result: scanTitle(s), severity: s.severity, affected_pct: s.affectedPct, date: s.createdAt.slice(0, 10) })),
  };
}

function applyActions(actions: ServerAction[] | undefined, ctx: BrainContext) {
  for (const a of actions ?? []) {
    if (a.type !== 'create_task') continue;
    const due = new Date(`${a.due_date}T${(a.time || '08:00').padStart(5, '0')}:00`);
    if (Number.isNaN(+due)) continue;
    const field = a.field_code ? getFields().find((f) => f.code.toLowerCase() === a.field_code!.toLowerCase()) : undefined;
    ctx.addTask({ title: a.title, fieldId: field?.id, due: due.toISOString(), priority: a.kind === 'spray' ? 'high' : 'medium', kind: a.kind });
  }
}

export type AiStatus = 'online' | 'offline' | 'no-key' | 'not-configured';

/** Check whether the AI backend is reachable and has an API key. */
export async function aiStatus(): Promise<AiStatus> {
  if (!API_URL) return 'not-configured';
  try {
    const res = await fetch(`${API_URL}/health`, { signal: AbortSignal.timeout(4000) });
    const j = (await res.json()) as { api_key_configured?: boolean };
    return j.api_key_configured ? 'online' : 'no-key';
  } catch {
    return 'offline';
  }
}

/**
 * EVO's brain.
 * - With VITE_API_URL set, questions go to the AI backend (Gemini or Claude) (services/api), which can
 *   answer any farming question, read crop photos, search the web and create tasks.
 * - If the backend isn't running, a small offline rule-based helper answers common questions.
 */
export async function askEvo(text: string, ctx: BrainContext): Promise<Reply> {
  if (API_URL) {
    let res: Response | undefined;
    try {
      res = await fetch(`${API_URL}/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          lang: ctx.lang,
          history: ctx.history
            .filter((m) => m.text)
            .slice(-12)
            .map((m) => ({ role: m.role === 'evo' ? 'assistant' : 'user', content: m.text })),
          image: ctx.image,
          farm: farmSnapshot(ctx),
        }),
        signal: AbortSignal.timeout(120_000),
      });
    } catch {
      res = undefined; // server not running / network down → offline helper below
    }
    if (res?.ok) {
      const data = (await res.json()) as Reply & { actions?: ServerAction[] };
      applyActions(data.actions, ctx);
      return { ...data, ai: true };
    }
    if (res) {
      // server is up but returned an error (missing key, rate limit…) – tell the farmer why
      let detail = 'EVO had a problem answering. Please try again.';
      try {
        detail = ((await res.json()) as { detail?: string }).detail ?? detail;
      } catch {
        /* keep default */
      }
      const local = ctx.image ? null : localReply(text, ctx);
      return local ? { ...local, note: `${detail} (Showing a basic offline answer.)` } : { text: detail, speech: detail };
    }
    const offline = localReply(text, ctx);
    return { ...offline, note: "EVO's AI server is offline, so this is a basic offline answer. Start the server in services/api for full answers." };
  }
  await new Promise((r) => setTimeout(r, 650 + Math.random() * 500));
  return localReply(text, ctx);
}

const has = (s: string, ...words: string[]) => words.some((w) => s.includes(w));

function cropIn(s: string): CropId | undefined {
  if (has(s, 'tomato', 'thakkali')) return 'tomato';
  if (has(s, 'paddy', 'rice', 'vee', 'kumbura')) return 'paddy';
  if (has(s, 'chili', 'chilli', 'miris')) return 'chili';
  if (has(s, 'banana', 'kesel')) return 'banana';
  if (has(s, 'potato', 'ala')) return 'potato';
  return undefined;
}

function diseasePlan(id: string, intro: string): Reply {
  const d = DISEASE_BY_ID[id];
  const steps = [d.cultural[0], d.biological[0] ?? d.cultural[1], d.chemical ? `If it is spreading, use a registered fungicide such as ${d.chemical.activeIngredient} ${d.chemical.formulation} at ${d.chemical.dosageText}. PHI ${d.chemical.phiDays} days.` : 'Ask your agriculture officer before using any chemical.'].filter(
    Boolean,
  ) as string[];
  return {
    text: `${intro} This looks like **${d.name}** on ${CROPS[d.crop].name.toLowerCase()} (${d.scientific}). Here's what you should do:`,
    steps,
    note: 'Spray in the early morning or evening and repeat after 7 days. Improve air circulation by pruning. For a confident diagnosis, scan a photo of the leaf.',
    speech: `This looks like ${d.name} on ${CROPS[d.crop].name.toLowerCase()}. First, ${steps[0].toLowerCase()} Then, ${steps[1]?.toLowerCase()} I've shown the full plan on screen.`,
  };
}

function localReply(raw: string, ctx: BrainContext): Reply {
  const s = raw.toLowerCase();
  const crop = cropIn(s);

  // greetings
  if (/^(hi|hello|hey|ayubowan|vanakkam)\b/.test(s) && s.length < 30) {
    const first = (useAppStore.getState().profile?.name ?? USER.name).split(' ')[0];
    return {
      text: `Hello ${first}! I'm EVO, your AI crop assistant. I can check crop health from a photo, identify pests, guide treatments, and manage your farm tasks. What would you like to do?`,
      speech: `Hello ${first}! I'm EVO. How can I help your farm today?`,
    };
  }

  // create a task: "remind me to ... tomorrow"
  const remind = s.match(/(?:remind me to|add (?:a )?task(?: to)?|schedule)\s+(.+)/);
  if (remind) {
    const tm = remind[1].match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
    let title = remind[1]
      .replace(/\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/g, '')
      .replace(/\b(tomorrow|today|in \d+ days?)\b/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    title = title.charAt(0).toUpperCase() + title.slice(1);
    const plus = s.includes('tomorrow') ? 1 : Number(s.match(/in (\d+) days?/)?.[1] ?? 0);
    const due = new Date();
    due.setDate(due.getDate() + plus);
    const hour = tm ? (+tm[1] % 12) + (tm[3] === 'pm' ? 12 : 0) : 8;
    due.setHours(hour, tm?.[2] ? +tm[2] : 0, 0, 0);
    const field = crop ? getFields().find((f) => f.crop === crop) : undefined;
    const t = ctx.addTask({ title, fieldId: field?.id, due: due.toISOString(), priority: 'medium', kind: has(s, 'spray') ? 'spray' : has(s, 'water', 'irrigat') ? 'irrigation' : has(s, 'fertili', 'urea') ? 'fertilizer' : 'other' });
    return { text: `Done ✅ I added **${t.title}** to your task calendar for ${formatWhen(t.due)}${field ? ` (${field.code})` : ''}.`, speech: `Done. I added ${t.title} to your calendar.` };
  }

  // diseases & symptoms
  if (has(s, 'blight', 'spot', 'yellow', 'brown', 'lesion', 'disease', 'ring')) {
    if (crop === 'paddy' || has(s, 'blast')) return diseasePlan('paddy-leaf-blast', "I've analysed the symptoms.");
    if (crop === 'chili') return diseasePlan('chili-leaf-spot', "I've analysed the symptoms.");
    if (crop === 'banana') return diseasePlan('banana-sigatoka', "I've analysed the symptoms.");
    if (has(s, 'late blight', 'water-soaked', 'white growth')) return diseasePlan('tomato-late-blight', "I've analysed the symptoms.");
    return diseasePlan('tomato-early-blight', "I've analysed the symptoms.");
  }
  if (has(s, 'blast')) return diseasePlan('paddy-leaf-blast', 'Leaf blast is a key paddy disease.');
  if (has(s, 'curl')) return diseasePlan('chili-leaf-curl', 'Leaf curling in chili is usually viral and spread by whiteflies.');

  // pests
  const pestId = has(s, 'aphid') ? 'aphid' : has(s, 'whitefl', 'white fl') ? 'whitefly' : has(s, 'thrip') ? 'thrips' : has(s, 'mite') ? 'mites' : has(s, 'planthopper', 'bph') ? 'bph' : has(s, 'armyworm') ? 'fall-armyworm' : null;
  if (pestId || has(s, 'pest', 'insect', 'bug')) {
    const p = PEST_BY_ID[pestId ?? 'aphid'];
    return {
      text: `**${p.name}** (${p.scientific}) is a ${p.group.toLowerCase()}. ${p.damage} Economic threshold: about ${p.thresholdPerLeaf} per leaf.`,
      steps: p.ipm,
      note: `Natural enemies to protect: ${p.enemies.map((e) => e.name).join(', ')}. Open Pest Identification to count pests from a photo.`,
      speech: `${p.name} is a ${p.group.toLowerCase()}. Start with: ${p.ipm[0]}`,
    };
  }

  // weather
  if (has(s, 'weather', 'rain', 'humid', 'temperature', 'forecast')) {
    const w = useAppStore.getState().weather;
    if (!w) return { text: "I don't have the weather for your area yet. Please connect to the internet and open the app again.", speech: "I don't have the weather yet." };
    const risk = riskAlerts(getFields(), w)[0];
    return {
      text: `In ${w.location} it's ${w.tempC}°C and ${w.condition.toLowerCase()}, humidity ${w.humidity}%, wind ${w.windKmh} km/h. Rain chance: today ${w.daily[0]?.rain ?? 0}%, tomorrow ${w.daily[1]?.rain ?? 0}%.`,
      note: risk ? `⚠️ ${risk.title} (${CROPS[risk.crop].name}): ${risk.message}` : undefined,
      speech: `It's ${w.tempC} degrees and ${w.condition.toLowerCase()}.${risk ? ` Watch out: ${risk.title.toLowerCase()} for ${CROPS[risk.crop].name.toLowerCase()}.` : ''}`,
      alert: !!risk,
    };
  }

  // tasks
  if (has(s, 'task', 'todo', 'to do', 'today', 'schedule', 'plan')) {
    const open = ctx.tasks.filter((t) => !t.done).sort((a, b) => +new Date(a.due) - +new Date(b.due));
    const today = open.filter((t) => dayDiff(t.due) <= 0);
    if (!open.length) return { text: 'You have no open tasks. Add tasks in My Farm, or tell me, for example: "remind me to water the chili tomorrow at 6".', speech: 'You have no open tasks.' };
    const fields = getFields();
    const list = (today.length ? today : open.slice(0, 3)).map((t) => `${t.title}${fieldOf(fields, t.fieldId) ? ` (${fieldOf(fields, t.fieldId)!.code})` : ''} – ${formatWhen(t.due)}`);
    return {
      text: today.length ? `You have ${today.length} task${today.length > 1 ? 's' : ''} today:` : 'Nothing is due today. Next up:',
      steps: list,
      speech: today.length ? `You have ${today.length} tasks today. First: ${today[0].title}.` : `Nothing is due today. Next is ${open[0]?.title}.`,
    };
  }

  // farm / field status
  if (has(s, 'field', 'farm', 'health', 'status', 'how are my')) {
    const fields = getFields();
    if (!fields.length) return { text: "You haven't added any fields yet. Open My Farm and tap Add Field, then I can track each field for you.", speech: "You haven't added any fields yet." };
    const lines = fields.map((f) => `${f.code} ${CROPS[f.crop].name}: ${f.health == null ? 'not scanned yet' : `${f.health}% health`}, ${f.stage.toLowerCase()}`);
    const worst = [...fields].filter((f) => f.health != null).sort((a, b) => (a.health ?? 0) - (b.health ?? 0))[0];
    return {
      text: `Here's your farm: ${fields.length} field${fields.length === 1 ? '' : 's'}, ${fields.reduce((a, f) => a + f.area, 0).toFixed(1)} acres.`,
      steps: lines,
      note: worst ? `${worst.code} (${CROPS[worst.crop].name}) needs the most attention right now.` : 'Scan a leaf from each field so I can tell you how healthy it is.',
      speech: worst ? `${worst.code}, the ${CROPS[worst.crop].name.toLowerCase()} field, needs the most attention.` : 'Scan your fields so I can check their health.',
    };
  }

  // spray calculation
  if (has(s, 'spray', 'mix', 'how much', 'dosage', 'dose')) {
    const fields = getFields();
    const f = (crop ? fields.find((x) => x.crop === crop) : undefined) ?? fields[0];
    if (!f) return { text: 'Add your field in My Farm first, then I can work out how much water and product you need (about 400 L of water per acre).', speech: 'Please add your field first.' };
    const water = f.area * 400;
    return {
      text: `For ${f.code} (${f.area} acres of ${CROPS[f.crop].name.toLowerCase()}) at 400 L water per acre you need about **${Math.round(water)} L of water**. At 0.5 ml/L that's **${Math.round(water * 0.5)} ml** of product (≈ ${Math.ceil(water / 16)} knapsack tanks of 16 L, 8 ml per tank).`,
      note: 'Always use the dosage and water volume printed on the product label. Wear gloves, mask and goggles.',
      speech: `You need about ${Math.round(water)} litres of water and ${Math.round(water * 0.5)} millilitres of product.`,
    };
  }

  // fertilizer
  if (has(s, 'fertili', 'urea', 'npk', 'nutrient')) {
    return {
      text: 'General guidance (follow the Department of Agriculture recommendation for your variety and soil test):',
      steps: ['Paddy (Bg 358): split urea – basal, tillering (2–3 weeks), panicle initiation.', 'Tomato/Chili: basal NPK, then top-dress every 3–4 weeks during flowering & fruiting.', 'Avoid excess nitrogen in humid weather; it increases blast and blight risk.'],
      speech: 'Split your fertilizer applications and avoid too much nitrogen in humid weather.',
    };
  }

  if (has(s, 'price', 'market', 'sell')) {
    return { text: 'Market prices from nearby economic centres are coming in a later version. For now, check your local Dedicated Economic Centre.', speech: 'Market prices are coming soon.' };
  }

  if (has(s, 'thank')) return { text: "You're welcome! Wishing you a healthy harvest 🌱", speech: "You're welcome! Wishing you a healthy harvest." };

  return {
    text: "I'm not sure about that yet. In demo mode I can help with:",
    steps: ['Crop diseases – "yellow spots on my tomato leaves"', 'Pests – "how do I control aphids?"', 'Weather and risk – "will it rain?"', 'Tasks – "what do I have today?" or "remind me to spray chili tomorrow"', 'Spray mix – "how much spray for my tomato field?"'],
    note: 'Full open-ended answers arrive when the AI backend is connected.',
    speech: "I'm not sure about that yet. Try asking about diseases, pests, weather or your tasks.",
  };
}
