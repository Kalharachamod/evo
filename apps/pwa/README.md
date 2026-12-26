# EVO – AI Crop Assistant (PWA)

React + Vite + TypeScript progressive web app. It runs in any browser on desktop and phones, and can be installed from the browser ("Add to Home Screen" / "Install EVO").

## Run

```bash
cd apps/pwa
npm install
npm run dev        # http://localhost:5173  (development)
npm run build      # type-check + production build with service worker
npm run preview    # http://localhost:4173  (test the installable/offline build)
```

To try it on your phone, connect the phone to the same Wi-Fi and open `http://<your-PC-IP>:5173`. The camera and microphone only work over **HTTPS** or on `localhost`. For phone testing, use a tunnel such as `npx localtunnel --port 5173`, or deploy to Netlify or Vercel.

## Screens

| Route | Screen |
|---|---|
| `/` | Dashboard: health stats, recent scans, tasks, weather and risk alerts, health trend, Ask EVO |
| `/scan` | Crop Image Analysis: upload, drag-and-drop or live camera, before/after heat-map, results, IPM steps, history |
| `/pests` | Pest Identification: detection boxes, counts, infestation compared with the economic threshold, 7-day chart, pest library |
| `/treatment` | Treatment Guidance: IPM workflow, chemical details + protective equipment, label scanner, spray calculator, safety notice |
| `/farm` | My Farm: satellite field map, field cards, crop profile, health timeline, task calendar, expenses and yield |
| `/assistant` | EVO assistant: animated face, voice in/out, chat, photo diagnosis in chat, farm context |

## What is real and what is demo

| Feature | Status |
|---|---|
| Heat-map, affected-area %, image quality | **Real**: calculated in the browser from the photo's pixels (colour lesion heuristic + Laplacian sharpness) |
| Disease name / confidence | Demo placeholder until the trained classifier is served (`POST /scan`) |
| Pest boxes and counts | Demo sample output until the YOLO model is served |
| Label scanner (OCR) | Demo |
| EVO answers | Local rule-based demo (diseases, pests, weather, tasks, spray mix, "remind me to…"). If `VITE_API_URL` is set, chat goes to `POST {VITE_API_URL}/assistant/chat` |
| Voice | Browser Web Speech API (best in Chrome/Edge). Sinhala and Tamil depend on the browser; the server STT/TTS is planned |
| Tasks, scan history, language, chat | Saved on the device (localStorage) |
| Offline | App shell, library and saved data work offline; map tiles are cached once viewed |

All screens that use demo output show a yellow "Demo mode" note.

## Structure

```
src/
  components/   layout (sidebar, top bar, mobile nav), ui kit, EvoAvatar, toast, install prompt
  features/     dashboard, scan, pests, treatment, farm, assistant
  data/         sample farm, diseases, pests, crops (replace with API data)
  lib/          analysis (image engine, spray maths), speech, formatting
  i18n/         English / Sinhala / Tamil strings
  store/        zustand store (persisted)
```

## Connecting the backend later

1. Set `VITE_API_URL=https://your-api` in `.env`.
2. Replace `analyzeCropImage` / `detectPests` in `src/lib/analysis.ts` with calls to the model endpoints.
3. The assistant already calls `POST /assistant/chat` with `{ message, lang, history }` and expects a reply shaped like `{ text, steps?, note?, speech? }`.

## Image credits

- `public/assets/*`: cropped from the EVO UI design mockups (EVO portrait, crop and pest photos, banners).
- `public/samples/tomato-blight.jpg`: "Alternaria solani – leaf lesions", Clemson University – USDA Cooperative Extension Slide Series, Bugwood.org (image 1233052), **CC BY 3.0 US**, via Wikimedia Commons. Cropped to remove the ID watermark.

> Pesticide dosages in `src/data/*.ts` are sample values. Before release, check each one against the product label and the Registrar of Pesticides list.
