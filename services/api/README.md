# EVO AI server

This is the FastAPI backend that gives EVO a real brain. By default it uses **Google Gemini (free tier)**. You can switch it to Claude (paid) with one setting.

With it, EVO can:

- answer **any farming question** (crops, soil, fertilizer, pests, diseases, irrigation, livestock, markets, schemes…) as a Sri Lankan agronomist, following IPM-first safety rules
- **look at crop photos** in the chat and on the Crop Analysis screen, and give a structured diagnosis
- reply in **English, Sinhala or Tamil**
- use the farmer's **farm data** sent by the app (fields, stages, tasks, weather, scans)
- **create tasks** in the app's calendar ("remind me to spray chili tomorrow at 7")

## Setup (free)

1. Get a free Gemini API key:
   - Go to <https://aistudio.google.com/apikey> and sign in with a Google account.
   - Click **Create API key** and copy it. No card is needed.
2. Start the server (Windows PowerShell):

   ```powershell
   cd services/api
   ./start.ps1
   ```

   On the first run it creates `.env` and stops. Open `.env`, paste your key after `GEMINI_API_KEY=`, and run `./start.ps1` again.
3. Check that the server is working at <http://localhost:8787/health>. It should show `"provider": "gemini"` and `"api_key_configured": true`.
4. The app (`apps/pwa`) already points at `http://localhost:8787` through `apps/pwa/.env`. Restart the app's dev server, then open the EVO Assistant screen. The badge should say **AI online**.

## Free tier limits

- Google sets the free limits per model and changes them from time to time. They are usually a few requests per minute and a few hundred to about a thousand per day for the Flash models. Check your current limits under **Rate limits** in AI Studio.
- When a limit is reached, EVO shows: "EVO has reached the free AI limit for now. Please wait a minute and try again."
- **Privacy:** on the free tier, Google may use your requests to improve its products. Don't send private or personal data. The paid tier (or Claude) doesn't do this.
- Web search (live prices and news) isn't used with Gemini. Instead, EVO tells the farmer that prices change and to check with the Department of Agriculture (1920) or HARTI.

## Settings (`.env`)

| Setting | Default | Meaning |
|---|---|---|
| `EVO_PROVIDER` | `gemini` | `gemini` (free) or `claude` (paid) |
| `GEMINI_API_KEY` | – | Your Google AI Studio key |
| `EVO_GEMINI_MODEL` | `gemini-flash-lite-latest` | Gemini model. `gemini-flash-lite-latest` always points to Google's newest Lite model and answers in a few seconds. `gemini-flash-latest` is smarter but took 20+ seconds per reply on the free tier when tested. |
| `GEMINI_TIMEOUT_MS` | `90000` | How long to wait for Gemini before giving up |
| `EVO_GEMINI_THINKING` | empty | Optional for Gemini 3 models: `MINIMAL` / `LOW` (faster) or `MEDIUM` / `HIGH` (deeper) |
| `ANTHROPIC_API_KEY` | – | Only needed with `EVO_PROVIDER=claude` |
| `EVO_MODEL` / `EVO_EFFORT` | `claude-opus-5-5` / `low` | Claude settings |
| `ALLOWED_ORIGINS` | `http://localhost:5173,http://localhost:4173` | Web addresses allowed to call the API |

With Claude, EVO can also search the web and show its sources.

## API

`POST /assistant/chat`

```json
{
  "message": "Why are my chili leaves curling?",
  "lang": "en",
  "history": [{ "role": "user", "content": "…" }, { "role": "assistant", "content": "…" }],
  "image": "data:image/jpeg;base64,… (optional)",
  "farm": { "today": "2026-11-20", "fields": [ … ] }
}
```

The reply is `{ text, steps, note, speech, actions, sources, model }`. `actions` holds tasks to add, for example `{ "type": "create_task", "title": "…", "due_date": "2026-11-21", "time": "07:00", "field_code": "F03", "kind": "spray" }`.

`POST /scan` is the crop photo diagnosis used by the Crop Analysis screen.

```json
{ "image": "data:image/jpeg;base64,…", "crop_hint": "Tomato", "lang": "en" }
```

It returns structured JSON (the schema is in `scan.py`) with these fields:

- `is_plant`, `photo_ok`, `photo_issue`
- `crop`, `crop_id`, `status` (healthy / disease / pest / deficiency / abiotic / uncertain / not_plant)
- `problem_name`, `scientific_name`, `known_id`, `confidence` (0–1), `severity`, `affected_percent`
- `description`, `signs`, `cultural`, `biological`
- `chemical_active_ingredient`, `chemical_dosage`, `chemical_phi_days`, `ppe`
- `consult_officer`, `other_possibilities`, `summary`

`POST /pests` is the pest detection used by the Pest Identification screen. It takes the same request as `/scan`.

It returns JSON (the schema is in `pests.py`) with these fields:

- `is_plant`, `photo_ok`, `photo_issue`, `crop`, `crop_id`
- `pests`: a list of `{ name, scientific_name, known_id, count, count_is_estimate, confidence, boxes }`. Each box is `[ymin, xmin, ymax, xmax]` on a 0–1000 scale.
- `leaves_visible`, `severity`, `damage_signs`, `beneficials`
- `cultural`, `biological`, `chemical_*`, `ppe`, `consult_officer`, `summary`

**Crowded photos:** when the first look finds 30 or more pests, or has to estimate a dense colony, `/pests` takes a close-up look:
- The photo is cut into 4 overlapping, zoomed-in parts, and each part is checked in parallel. That's 4 extra AI requests.
- The AI puts one dot on each live pest. These are returned as `points` (`[y, x]`, 0–1000 scale).
- Parasitized aphid "mummies" are counted separately as `parasitized_count`.
- The result has `close_up: true`.
- If the free-tier limit is hit during the close-up, the first-look result is returned instead.

`POST /treatment/pests` gives a separate IPM plan for each pest found by `/pests`. It is used by the Treatment Guide after a pest scan, and it's text only (no photo).
- It takes the crop, leaves checked, each pest's count, count per leaf and economic threshold (ET), plus any beneficial insects and mummies seen.
- For each pest it returns an `analysis`, a `decision` (`monitor` / `ipm` / `chemical`) with the reason, `cultural` and `biological` steps, `chemical_*` (filled only for `chemical`), `recheck_days` and `watch_for`.
- It also returns `priority`, `combined` tips, `ppe`, `consult_officer` and `summary`.
- Safety rule in `treatment.py`: a pest below its known ET never gets a chemical, even if the AI suggests one.

Both `/scan` and `/pests` reject photos smaller than 224 px on the short side with HTTP 422, which means "please retake the photo".

## Notes

- Keep `.env` private. It is listed in `.gitignore`.
- The Gemini code is in `gemini_provider.py`. The Claude code is in `main.py`. Both use the same prompts (`evo_prompt.py`, `scan.py`).
