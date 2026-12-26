# EVO — AI Crop Assistant: Project Plan

> An AI farming companion that looks at your crops, finds diseases and pests (on crops and on farm animals), tells you what to do about them, and talks with you through an animated assistant face, a bit like "Jarvis" for the farm.

---

## 1. Vision & Goals

| Goal | What success looks like |
|---|---|
| **See** crop health | Farmer takes a photo, gets a diagnosis in under 5 seconds with a confidence score |
| **Identify** pests & diseases | Detects the top 40+ diseases and pests for the target crops, at ≥90% accuracy on test data |
| **Guide** treatment | Gives step-by-step treatment: organic and IPM options first, then registered pesticides with label dosage |
| **Manage** crops | Each field/crop has its own record: growth stage, health history, tasks, yield |
| **Protect** livestock | Farmer photographs a cow, pig, goat or chicken and learns which pests or parasites are on it (ticks, lice, mites, flies, mange), how bad it is, and a safe treatment with the right dose and withdrawal period |
| **Talk** naturally | A voice assistant with an animated face that answers any farming question in English, Sinhala or Tamil |

**Target users:** smallholder farmers, livestock farmers (cattle, pigs, goats, poultry), home gardeners, agricultural extension officers, and agri students.
**Countries:** Sri Lanka first. The farmer chooses a country, and treatment advice (organic standard, registered pesticides, where to buy) follows that country's rules.
**Initial crops (Sri Lanka focus):** Paddy (rice), Tomato, Chili, Potato, Banana, Coconut, Tea, Maize, Brinjal, Beans.

---

## 2. Core Feature Set

### 2.1 Crop Image Analysis (Health Check)
- Take a photo with the camera, or upload one (leaf, stem, fruit, whole plant).
- Pipeline:
  1. **Image quality check:** blur, lighting, and "is this a plant?" filter
  2. **Crop identification:** works out which crop it is
  3. **Disease / deficiency classification:** e.g. Leaf Blast, Early Blight, nitrogen deficiency
  4. **Lesion segmentation:** highlights affected areas and estimates **severity %**
- Output: diagnosis, confidence, severity (Low / Medium / High), heat-map overlay, and next steps.
- Low-confidence results (< 70%) ask for another photo or send the case to an expert.

### 2.2 Pest Identification
- Object detection (YOLO-style) for insects and their damage patterns: brown planthopper, fall armyworm, aphids, whitefly, mites, fruit borer, and others.
- Counts pests per photo and gives an **infestation level** compared against economic threshold levels.
- Pest library: life cycle, damage symptoms, active season, natural enemies.
- **Built now (AI vision, before the trained model):**
  - Gemini finds each pest, counts it and marks it with boxes.
  - Crowded photos get a close-up pass: 4 zoomed parts, one dot per live insect.
  - Parasitized "mummies" and beneficial insects (ladybirds etc.) are reported separately and not counted as pests.
  - Infestation level = pests per leaf compared with the economic threshold (ET).
  - Photos taken while the AI can't be reached are saved and checked automatically later (up to 5).

### 2.3 Pesticide & Treatment Guidance
- Recommendation order (IPM-first):
  1. Cultural and mechanical control
  2. Biological control (natural enemies, bio-pesticides)
  3. Chemical control, using **registered products only**
- For each chemical recommendation: active ingredient, label dosage, pre-harvest interval (PHI), protective equipment, mode-of-action group (for resistance rotation).
- **Per-pest treatment plan:** after a pest scan, each pest found gets its own tab. Each tab shows:
  - an analysis: count, per leaf, how far it is from ET, and what the pest does;
  - a decision (Monitor only / Start IPM / Spray needed) with the reason;
  - signs to watch for;
  - the IPM steps;
  - "Add to tasks" (treatment + re-check reminder).
  - With several pests, EVO says which to treat first and how to treat them together.
- **Natural enemies first:** if ladybirds or mummies are present, EVO recommends no spray even above ET, so they aren't killed.
- **Safety rule (server-side):** a pest below its known ET never gets a chemical recommendation, even if the AI suggests one.
- **Country-based organic treatment:**
  - 2–4 organic options per pest that are allowed under the farmer's country's organic standard (e.g. Sri Lanka SLS 1324, India NPOP, Kenya KEBS, USDA NOP, EU 2018/848) and easy to get there.
  - Each option has a recipe, how to use it, and where to buy it, with local plant names (e.g. neem = kohomba in Sri Lanka).
- **"I farm organically" mode:** hides all chemical advice and the spray calculator.
- **Pesticide label scanner:** photograph a bottle and use OCR to show the active ingredient, whether it is suitable for the detected problem, and safety warnings.
- **Spray calculator:** field area + product → amount of product and water to mix.
- Safety guardrails: no off-label or banned-product advice; always show PPE and PHI warnings.

### 2.4 Crop-wise Farm Management
- **My Farm:** add fields with a GPS boundary, area, soil type and irrigation type.
- **Crop profiles per field:** variety, planting date, auto-calculated growth stage.
- **Health timeline:** every scan saved per field, with a trend graph of severity over time.
- **Task calendar:** auto-generated fertilizer, irrigation, weeding and spray schedule for each crop and stage; push reminders.
- **Expense & yield log:** inputs, labour, harvest, profit per season.
- **Weather integration:** forecast plus disease-risk alerts (e.g. "high humidity: blast risk for paddy in the next 3 days").

### 2.5 "EVO" — The AI Voice Assistant with a Face
- **Animated face/avatar:** a holographic-style face that reacts while it talks:
  - Lip-sync (viseme-based) while speaking
  - States: idle (breathing/blinking), listening (glow pulse), thinking (rotating rings), speaking, alert (red tint for urgent issues)
- **Voice in / voice out:** wake word ("Hey EVO"), speech-to-text, text-to-speech, with an option to interrupt it mid-speech.
- **Multimodal:** the farmer can show a photo during the conversation ("EVO, what's wrong with this leaf?").
- **Tool-using agent:** the assistant can *do* things, not only answer:
  - `analyze_image`, `identify_pest`, `get_weather`, `get_field_status`
  - `create_task`, `log_expense`, `calculate_spray_mix`, `get_market_price`
  - `search_knowledge_base` (RAG over agri guides and pesticide registry)
- **Memory:** remembers the farmer's fields, crops, past problems and preferences.
- **Languages:** English, Sinhala and Tamil, with replies in the same language the farmer used.
- **Personality:** calm, concise, practical; always says how confident it is and when to call an expert.

### 2.6 Livestock Pest Check (new)
- **Animals:** cattle (cows, buffalo), pigs, goats, poultry first.
- **Photo scan:** the farmer photographs the animal (skin, ears, udder, legs, tail) and EVO finds external pests and parasites:
  - ticks, lice, mites / mange, flies (horn fly, stable fly, myiasis / maggot wounds), fleas
  - visible signs such as hair loss, scabs, wounds and skin lesions
- **Infestation level** per animal (Low / Medium / High), with a count or estimate where possible.
- **Treatment plan per pest:**
  - non-chemical first: cleaning sheds and bedding, removing ticks by hand, pasture rotation, fly traps
  - organic options allowed under the country's organic livestock standard
  - registered veterinary products only: active ingredient, method (pour-on, spray, dip, injection), **dose by animal weight**, and **withdrawal period for milk, meat and eggs**
- **Safety guardrails:**
  - a product is only suggested for the animal it is labelled for (some are toxic to other animals)
  - always show the withdrawal period, so milk and meat are not sold too early
  - "See a vet now" for serious cases: large wounds, maggots, a weak or sick animal, young animals, pregnant animals
  - no prescription-only medicine advice; EVO tells the farmer to get it from a vet
- **Livestock records:** add animals (species, tag or name, age, weight), scan and treatment history, and follow-up tasks (re-check, repeat dose, withdrawal end date).
- **Assistant:** EVO can answer livestock pest questions and add livestock tasks.

---

## 3. New / Advanced Features (Roadmap Extras)

| # | Feature | Description |
|---|---|---|
| 1 | **Offline mode** | In-browser ONNX Runtime Web / TF.js model for core disease detection without internet; scans are queued in IndexedDB and synced later |
| 2 | **Disease outbreak map** | Anonymized community scans shown on a map; alerts when a disease spreads nearby |
| 3 | **Yield prediction** | Estimate harvest from crop stage, health history, weather and inputs |
| 4 | **Soil health analysis** | Enter a soil test (or photo of a test-kit strip) to get fertilizer recommendations (NPK) |
| 5 | **Market price tracker** | Daily prices for crops at nearby economic centres; best-time-to-sell hints |
| 6 | **Expert connect** | Hand off a low-confidence case to an agri officer with the full scan history |
| 7 | **Drone / satellite view** | NDVI from Sentinel-2 imagery per field; flags stressed zones |
| 8 | **IoT sensor support** | Soil moisture / temperature sensors feed irrigation advice |
| 9 | **Daily briefing** | Each morning EVO speaks: weather, today's tasks, risks, prices |
| 10 | **Community forum** | Farmers share photos and solutions; expert-verified answers are badged |
| 11 | **Gamified learning** | Short lessons and quizzes on IPM and safe pesticide use |
| 12 | **Report export** | PDF field-health and season reports (for loans, insurance, subsidies) |
| 13 | **AR scan mode** | Live camera overlay that marks diseased leaves in real time |
| 14 | **Seed & variety advisor** | Suggests varieties by region, season and disease resistance |

---

## 4. System Architecture

```
 ┌────────────────────────────────────────────────────────────────┐
 │  EVO PWA (React + Vite + TypeScript), one app, installable      │
 │  Farmer views: camera scan, voice assistant + avatar, My Farm   │
 │  Officer/Admin views: dashboards, outbreak map (role-based)     │
 │  Service worker: offline cache, sync queue, push notifications  │
 └───────────────────────────────┬────────────────────────────────┘
                                 │  REST + WebSocket (voice/stream)
                        ┌────────▼───────┐
                        │  API Gateway    │  (FastAPI, JWT auth)
                        └───────┬────────┘
      ┌──────────────┬──────────┼──────────────┬──────────────────┐
┌─────▼─────┐ ┌──────▼─────┐ ┌──▼─────────┐ ┌──▼──────────┐ ┌─────▼──────┐
│ Vision    │ │ Assistant  │ │ Farm Mgmt  │ │ Knowledge   │ │ Integrations│
│ Service   │ │ Agent      │ │ Service    │ │ Base (RAG)  │ │ weather,    │
│ classify, │ │ LLM + tools│ │ fields,    │ │ vector DB   │ │ prices, maps│
│ detect,   │ │ STT / TTS  │ │ tasks, logs│ │ agri docs,  │ │ satellite   │
│ segment   │ │ memory     │ │            │ │ pesticides  │ │             │
└─────┬─────┘ └──────┬─────┘ └──┬─────────┘ └──┬──────────┘ └─────────────┘
      └──────────────┴──────────┴──────────────┘
              PostgreSQL + PostGIS │ Redis │ Object storage (images)
```

### Tech Stack

| Layer | Choice |
|---|---|
| UI | **React 18 + TypeScript + Vite**, React Router, Tailwind CSS + shadcn/ui, TanStack Query, Zustand |
| PWA | `vite-plugin-pwa` (Workbox) service worker, Web App Manifest, IndexedDB (Dexie.js), Background Sync, Web Push |
| Camera & media | `getUserMedia` / `<input capture>`, MediaRecorder (voice), browser-side image compression |
| Maps | Leaflet (react-leaflet) with offline tile caching |
| Avatar face | Three.js / React Three Fiber (3D hologram) **or** Rive (2D animated); viseme lip-sync; Framer Motion for UI |
| On-device AI | ONNX Runtime Web / TensorFlow.js (WebGPU → WASM fallback) for offline diagnosis |
| Backend | Python FastAPI, Celery workers for heavy inference |
| Vision models | PyTorch: EfficientNet-V2 / ViT (classification), YOLOv8/v11 (pests), U-Net / SAM (segmentation); export to ONNX (server + browser) |
| LLM assistant | **Google Gemini free tier** by default (`gemini-flash-lite-latest`, about 4 s per answer) for chat, photo diagnosis, pest detection and treatment plans. Claude API (`claude-opus-5-5`) can be switched on with `EVO_PROVIDER=claude` (paid; adds web search) |
| Speech | Whisper (STT), neural TTS with Sinhala/Tamil support |
| RAG | pgvector or Qdrant, embeddings over curated agri documents |
| Database | PostgreSQL + PostGIS, Redis (cache/sessions) |
| Storage | S3-compatible (MinIO locally) |
| DevOps | Docker, GitHub Actions, deploy on a cloud VM / Render / Railway |

---

### PWA Approach
One React codebase serves phones, tablets and desktops. Farmers install it from the browser ("Add to Home Screen"), so there's no app store.

| PWA capability | How EVO uses it |
|---|---|
| **Installable** | Web App Manifest (name, icons, theme colour, `display: standalone`); custom install prompt |
| **Offline shell** | Workbox precaches the app shell; pages and the pest/disease library work without internet |
| **Offline data** | IndexedDB (Dexie) stores fields, tasks, scan history, and the offline model |
| **Offline scans** | Photo is diagnosed in-browser (ONNX Runtime Web), then queued and synced to the server via Background Sync |
| **Caching strategy** | Cache-first for static assets and map tiles; network-first for weather/prices; stale-while-revalidate for the knowledge library |
| **Push notifications** | Web Push for task reminders, weather/disease alerts, outbreak warnings |
| **Camera & mic** | `getUserMedia` for live scan and voice; requires HTTPS |
| **Responsive UI** | Mobile-first layouts; the same app shows officer/admin dashboards on desktop |

**PWA limitations to plan around**
- **iPhone:** Web Push only works after the app is added to the Home Screen (iOS 16.4+). Background Sync isn't supported on iOS, so sync runs when the app is next opened.
- **Wake word ("Hey EVO")** only works while the app is open in the foreground; browsers don't allow always-on background listening. Use a large mic button as the main trigger.
- **Browser speech:** the Web Speech API has weak Sinhala/Tamil support and is missing in some browsers, so stream audio to the server (Whisper) and use server TTS.
- **Storage:** browsers can clear storage when the device is low on space. Call `navigator.storage.persist()` and keep the offline model small (< 20 MB, quantized).

### Web UI vs Phone UI (same app)
Opening the site on a laptop or desktop gives the full **web UI**; opening it on a phone gives the mobile layout. Both come from one React codebase, using responsive layouts.

| | Phone (installed PWA) | Desktop / laptop browser (web UI) |
|---|---|---|
| **Navigation** | Bottom tab bar: Scan · Farm · EVO · Alerts · Profile | Left sidebar + top bar |
| **Scan** | Live camera, one-tap capture | Drag-and-drop / multi-image upload, side-by-side heat-map view |
| **EVO assistant** | Full-screen avatar, big mic button | Avatar panel docked on the right, chat beside the main content |
| **My Farm** | Card list per field | Map of all fields + data tables + charts |
| **Dashboards** | Simple summary cards | Full analytics: health trends, expenses vs yield, scan history |
| **Officer/Admin** | Not shown (or basic view) | Outbreak map, case review queue, user and pesticide-database management, reports |

Breakpoints: mobile < 768px, tablet 768–1279px, desktop ≥ 1280px.

### Suggested Frontend Structure
```
apps/pwa/
├─ public/            # manifest icons, offline model files
├─ src/
│  ├─ app/            # router, providers, layout
│  ├─ features/
│  │  ├─ scan/        # camera, image check, results, heat-map
│  │  ├─ pests/       # pest detection + library
│  │  ├─ treatment/   # IPM recommendations, spray calculator, label scanner
│  │  ├─ farm/        # fields, crop cycles, tasks, expenses
│  │  ├─ assistant/   # chat, voice, avatar (R3F/Rive)
│  │  └─ dashboard/   # officer/admin views
│  ├─ lib/            # api client, db (Dexie), onnx runtime, i18n
│  └─ sw.ts           # custom service worker (Workbox)
└─ vite.config.ts     # vite-plugin-pwa config
```

---

## 5. Data & Model Plan

### Datasets
- **PlantVillage** (38 classes, about 54k leaf images): baseline
- **PlantDoc** (real field images): improves accuracy in field conditions
- **IP102** (insect pests, 102 classes): pest detection
- **Rice leaf disease datasets** (Kaggle / UCI): paddy-specific
- **Livestock pest images:** public tick, lice, mite and mange image sets, plus own photos from local farms labelled with help from vets and animal-science students
- **Own local data:** photos from Sri Lankan fields, labelled with help from agri students/officers (key to real-world accuracy)

### Training Strategy
1. Transfer learning from ImageNet weights → fine-tune per crop group.
2. Heavy augmentation: lighting, blur, background clutter, rotation.
3. Separate models: crop ID → crop-specific disease model (better accuracy than one huge model).
4. Metrics: accuracy, macro-F1, per-class recall, confusion matrix; test on **field photos**, not only lab images.
5. Continual learning: farmer-confirmed and expert-verified scans feed the next training round.

### Knowledge Base Sources
- Department of Agriculture crop guides
- Registered pesticide list from the Registrar of Pesticides
- FAO / IRRI IPM guides
- Registered veterinary medicines per country (in Sri Lanka, with the Department of Animal Production and Health) and their withdrawal periods
- National organic standards per country (e.g. SLS 1324 Sri Lanka, NPOP India, USDA NOP, EU 2018/848, IFOAM)
- Each answer that uses the KB cites the source document.

---

## 6. Database (Core Entities)

```
User(id, name, phone, language, country, location, role, organic_only)
Farm(id, user_id, name, location)
Field(id, farm_id, boundary_geojson, area, soil_type, irrigation)
CropCycle(id, field_id, crop, variety, planted_on, stage, status)
Scan(id, crop_cycle_id, image_url, crop_pred, disease_pred, pest_preds, confidence, severity, created_at)
PestScan(id, field_id, crop, leaves, counts[{pest, count, estimate, confidence}], beneficials[], parasitized, level, created_at)
Recommendation(id, scan_id, type, content, products[], safety_notes)
PestPlan(id, pest_scan_id, country, organic_standard, plans[{pest, analysis, decision, cultural[], biological[], organic[], chemical, recheck_days}])
Task(id, crop_cycle_id, type, due_date, status, source[auto|manual|assistant])
Expense(id, crop_cycle_id, category, amount, date)
Harvest(id, crop_cycle_id, quantity, price, date)
Conversation(id, user_id, messages[], summary)
Pesticide(id, country, name, active_ingredient, reg_no, moa_group, crops[], targets[], dosage, phi_days, toxicity_class, banned)
OrganicInput(id, country, name, standard, targets[], recipe, where_to_get)
Animal(id, farm_id, species, tag, name, sex, birth_date, weight_kg)
AnimalScan(id, animal_id, image_url, pests[{pest, count, estimate, confidence}], signs[], level, created_at)
AnimalTreatment(id, animal_scan_id, product_id, dose, method, given_on, milk_withdrawal_until, meat_withdrawal_until)
VetProduct(id, country, name, active_ingredient, reg_no, species[], targets[], method, dose_per_kg, milk_withdrawal_days, meat_withdrawal_days, prescription_only)
```

---

## 7. Development Roadmap

> **Progress (2026-11-19):** The frontend PWA is built in `apps/pwa`, covering all 6 screens from the UI designs with demo data. See `apps/pwa/README.md` for what is real and what is demo.
>
> **Progress (2026-11-21):** The FastAPI backend (`services/api`) runs on the free Gemini API and is tested with real photos.
> - **Real now:**
>   - Crop Analysis (`/scan`)
>   - Pest Identification with counts and boxes (`/pests`)
>   - a per-pest treatment plan with country-based organic options (`/treatment/pests`)
>   - the EVO chat assistant with task creation (`/assistant/chat`)
>   - the offline photo queue
>   - farmer registration: the country and organic choice shape all AI advice; an organic farm never gets chemical advice (enforced on the server)
>   - My Farm and the Dashboard use the farmer's own fields, scans, tasks, expenses and harvests, plus real weather and weather-based risk alerts (a new farmer starts empty)
> - **Still demo:**
>   - pesticide label scanner
>   - dosages (not yet checked against the Registrar of Pesticides list)
>   - own trained models

### Phase 0: Setup (Week 1)
- [ ] Repo structure (monorepo: `apps/pwa`, `services/api`, `ml/`)
- [ ] Vite + React + TS scaffold with `vite-plugin-pwa`, manifest, app icons, HTTPS dev server (camera/mic need HTTPS)
- [ ] Docker compose: Postgres, Redis, MinIO
- [ ] CI pipeline, lint, formatting

### Phase 1: Vision MVP (Weeks 2–4)
- [ ] Train disease classifier on PlantVillage + PlantDoc (3–4 crops first: tomato, potato, paddy, chili)
- [x] FastAPI `/scan` endpoint returning diagnosis + confidence (Gemini vision for now; photos under 224 px rejected with "retake")
- [x] PWA: camera capture → compress → upload → result screen
- [ ] Grad-CAM heat-map overlay

### Phase 2: Pests + Treatment (Weeks 5–6)
- [x] AI pest detection with counts, boxes, ET-based infestation level, close-up count for crowded photos (`/pests`, Gemini)
- [ ] YOLO pest detector (IP102 subset for target crops). Needed for exact counts in dense colonies and for offline use
- [x] IPM recommendation engine: per-pest analysis, decision, IPM steps, treatment order (`/treatment/pests`)
- [x] Country-based organic treatment + "I farm organically" mode
- [ ] Registered pesticide database (Registrar of Pesticides, Sri Lanka) so chemical advice is limited to registered products
- [ ] Real label scanner (Gemini vision: read the label, check it matches the recommendation)
- [x] Spray calculator, safety warnings
- [ ] Before/after follow-up scan comparison

### Phase 2b: Livestock Pest Check (new; schedule to be agreed)
- [ ] Livestock profile: add animals (species, tag, age, weight) to My Farm
- [ ] `/livestock/pests` endpoint: Gemini vision finds ticks, lice, mites, flies and skin signs on cattle, pigs, goats and poultry, with an infestation level
- [ ] Livestock treatment plan: non-chemical first, organic options, then registered veterinary products with dose by weight and milk/meat withdrawal periods
- [ ] Registered veterinary medicines list (Sri Lanka first) so product advice is limited to registered products for that animal
- [ ] Safety rules on the server: species check, withdrawal period always shown, "See a vet" for serious cases
- [ ] Livestock scan and treatment history, follow-up and withdrawal-end tasks
- [ ] Assistant: livestock questions and tasks

### Phase 3: Farm Management (Weeks 7–8)
- [x] Fields per farmer: "Add Field" (crop, variety, acres, planting date, soil, watering, optional GPS). Growth stage comes from the planting date; health and health history come from the farmer's own scans. New farmers start with an empty farm (no sample data)
- [x] Expenses (in the farmer's currency) and harvest records, irrigation planning per field
- [ ] Draw exact field boundaries on the map (fields are squares of the right size for now), crop cycles
- [ ] Health timeline, task calendar, Web Push notifications (VAPID). Tasks can already be added from the treatment plan and by the assistant
- [x] Login with **Supabase** (free): Sign in (`/login`, phone + 6-digit PIN), Create account (`/signup`), Profile + Log out (`/profile`). Profile and farm data are kept in Supabase Postgres (`services/supabase/schema.sql`, Row Level Security) and synced from the phone, so a farmer can sign in on any phone. Setup: `services/supabase/README.md`
- [ ] Forgot-PIN self-service (needs a paid SMS gateway; an admin resets it in Supabase for now)
- [x] Farmer registration (name, phone, country, district, crops, organic yes/no). Shown on first open; edit it from the profile button. The country and organic choice are sent with every AI request (scan, pests, treatment, chat). Saved on the phone for now; moves to the `User` table when the database is added
- [x] Weather API + disease-risk alerts: real forecast from Open-Meteo (free, no key) for the farmer's district; alerts come from simple rules (wet/humid spells → fungal diseases, hot dry spells → mites/thrips) for the crops in the farmer's fields

### Phase 4: EVO Assistant (Weeks 9–11)
- [x] Chat with LLM + tool calling (`create_task`; more tools to connect)
- [ ] RAG knowledge base
- [ ] Voice: STT + TTS + wake word
- [ ] Animated face: idle / listening / thinking / speaking states + lip-sync
- [ ] Sinhala & Tamil support

### Phase 5: Advanced (Weeks 12–14)
- [x] Offline pest-photo queue (saved on the phone, checked automatically when the AI is back)
- [ ] Offline in-browser model (ONNX Runtime Web) + Background Sync
- [ ] Outbreak map, market prices, daily briefing
- [ ] PDF reports, expert connect

### Phase 6: Testing & Launch (Weeks 15–16)
- [ ] Field testing with real farmers (usability + accuracy)
- [ ] Performance tuning, security review
- [ ] Documentation, demo video, final presentation

---

## 8. Assistant Design Details

**System prompt essentials**
- Role: expert agronomist assistant for Sri Lankan farmers.
- Always: say how confident it is, recommend IPM first, cite sources, include PPE and PHI for chemicals.
- Never: recommend banned or unregistered pesticides, or claim certainty from a single blurry image.
- Short spoken answers (2–4 sentences); details shown on screen.

**Avatar state machine**
```
IDLE ──wake word / tap──▶ LISTENING ──speech end──▶ THINKING ──first token──▶ SPEAKING
  ▲                                                                       │
  └───────────────────────────── done / interrupted ◀────────────────────┘
ALERT state can override any state for urgent warnings (outbreak, severe infection)
```

**Latency targets:** voice-to-first-audio < 2 s, image diagnosis < 5 s.

---

## 9. Non-Functional Requirements
- **Privacy:** farm locations are private by default; outbreak map uses anonymized, location-blurred data.
- **Low bandwidth:** compress images on the device before upload; works on 3G.
- **Accessibility:** voice-first for low-literacy users; large icons; simple language.
- **Security:** JWT auth, rate limiting, signed image URLs.
- **Explainability:** heat-maps + "why" explanations for each diagnosis.

---

## 10. Risks & Mitigations

| Risk | Mitigation |
|---|---|
| Lab-trained models fail on real field photos | Collect local field data; train on PlantDoc; quality-check images |
| Wrong pesticide advice causes harm | Registered-product DB only, IPM-first, confidence thresholds, expert hand-off |
| Poor Sinhala/Tamil speech quality | Test several STT/TTS providers; fall back to text |
| LLM API cost | Free Gemini tier by default; fast "lite" model; treatment plans saved on the phone so they aren't requested twice |
| Free-tier limits (requests per minute/day) | Clear "please wait a minute" message; offline queue retries later; close-up pass falls back to the first look |
| AI-made doses or organic recipes are wrong | Shown as "not yet verified"; ET safety rule on the server; load official registered-pesticide and organic-input lists per country |
| Photo counts are estimates | Marked with "~"; farmer told to check 10 leaves by hand before spraying |
| Rural connectivity | Offline model + sync queue |

---

## 11. Team Split (suggested for 4 members)

| Member | Ownership |
|---|---|
| 1 | ML: disease + pest models, dataset collection, model export |
| 2 | Backend: FastAPI, DB, farm management, integrations |
| 3 | React PWA: UI, camera flow, offline/service worker, dashboards, maps |
| 4 | Assistant: LLM agent, RAG, voice pipeline, animated avatar |

---

## 12. Next Immediate Steps
1. Get the **Registrar of Pesticides registered list** and DOA crop recommendations. Load them so chemical advice only uses registered products.
2. Make the **label scanner** real (Gemini vision) and add the **before/after follow-up** comparison.
3. Give Crop Analysis (disease) results the same per-problem treatment plan with country-based organic options.
4. Train the own models: disease classifier (PlantVillage + PlantDoc) and YOLO pest detector (IP102). This is the research part and enables offline diagnosis.
5. Test "Add to Home Screen" on Android and iPhone; prototype the avatar face.
6. Start the **Livestock Pest Check**: animal profiles, the `/livestock/pests` scan, and the registered veterinary medicines list with withdrawal periods.
