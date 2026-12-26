import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BookOpen, Bug, CalendarDays, Check, ChevronRight, Clock, CloudUpload, Gauge, Info, Leaf, Maximize2, ScanLine, Search, ShieldCheck, Sparkles, Plus, Sprout, Bug as BugIcon } from 'lucide-react';
import { SAMPLE_PEST_RESULT, toJpegDataUrl, type PestResult } from '@/lib/analysis';
import { aiDetectPests, assessPests as assess, isUsablePestResult, pestRecord } from '@/lib/aiPests';
import { ScanError } from '@/lib/aiScan';
import { usePestQueueEvents } from '@/lib/pestQueue';
import { aiStatus } from '@/features/assistant/brain';
import { PESTS, PEST_BY_ID } from '@/data/pests';
import { CROPS } from '@/data/crops';
import { ENEMY_PHOTO, IMG } from '@/data/assets';
import { formatDate } from '@/lib/format';
import { MAX_PENDING_PESTS, uid, useAppStore } from '@/store/useAppStore';
import type { CropId } from '@/types';

const PEST_CROPS: CropId[] = ['chili', 'tomato', 'brinjal', 'paddy', 'maize'];
const card = 'rounded-2xl border border-[#e7eee4] bg-white/95 shadow-card';
const PEST_THUMB: Record<string, string> = { aphid: IMG.thumbAphid, whitefly: IMG.thumbWhitefly };
const BOX_STYLES = [
  { border: 'border-orange-500', tag: 'bg-orange-500 text-white' },
  { border: 'border-yellow-400', tag: 'bg-yellow-400 text-slate-900' },
  { border: 'border-sky-500', tag: 'bg-sky-500 text-white' },
  { border: 'border-fuchsia-500', tag: 'bg-fuchsia-500 text-white' },
];
const CHART_COLORS = ['#2f9e44', '#8fd18a', '#f5a524'];
const round1 = (n: number) => Math.round(n * 10) / 10;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function PestPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const lang = useAppStore((s) => s.lang);
  const pestScans = useAppStore((s) => s.pestScans);
  const addPestScan = useAppStore((s) => s.addPestScan);
  const queuePestPhoto = useAppStore((s) => s.queuePestPhoto);
  const pendingCount = useAppStore((s) => s.pendingPests.length);
  const queued = usePestQueueEvents((s) => s.last);
  const [src, setSrc] = useState(IMG.pestSample);
  const [crop, setCrop] = useState<CropId>('chili');
  // the design opens on the sample photo with example results
  const [result, setResult] = useState<PestResult | null>(SAMPLE_PEST_RESULT);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ title: string; text: string } | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('aphid');
  const [selected, setSelected] = useState('aphid');
  const [tab, setTab] = useState<'details' | 'life' | 'manage'>('details');
  const [full, setFull] = useState(false);
  // id of the saved pest scan now on screen (for its treatment plan)
  const [recordId, setRecordId] = useState<string | null>(null);
  const [imgAspect, setImgAspect] = useState(1.5);
  const frameAspect = full ? (window.innerWidth - 32) / (window.innerHeight - 32) : 1.5;

  // a photo saved while offline has just been checked: show it here
  useEffect(() => {
    if (!queued) return;
    setSrc(queued.image);
    setResult(queued.result);
    setRecordId(queued.id);
    setNotice(null);
  }, [queued]);

  const isSample = !!result?.demo;
  const ai = result?.ai;
  const notPlant = !!ai && !ai.isPlant;

  const onFile = async (f?: File) => {
    if (!f) return;
    if (fileRef.current) fileRef.current.value = ''; // allow choosing the same file again
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return setNotice({ title: 'Unsupported file', text: 'Please choose a JPG, PNG or WebP photo.' });
    if (f.size > 10 * 1024 * 1024) return setNotice({ title: 'Photo too large', text: 'Please choose a photo under 10 MB.' });
    const url = URL.createObjectURL(f);
    setSrc(url);
    setResult(null);
    setRecordId(null);
    setNotice(null);
    setBusy(true);
    try {
      const image = await toJpegDataUrl(url);
      // no AI right now (no signal, server off): keep the photo and check it automatically later
      const saveForLater = (why: string) => {
        const ok = queuePestPhoto({ id: uid(), date: new Date().toISOString(), crop, image });
        setNotice(
          ok
            ? { title: 'Photo saved – EVO will check it later', text: `${why} Your photo is saved on this phone and will be checked automatically when EVO's AI is reachable again.` }
            : { title: 'Pests not checked', text: `${why} ${MAX_PENDING_PESTS} photos are already waiting to be checked, so this one was not saved.` },
        );
      };
      const status = await aiStatus();
      if (status !== 'online') {
        saveForLater(
          status === 'no-key'
            ? 'The AI server has no API key yet (add your free GEMINI_API_KEY in services/api/.env).'
            : !navigator.onLine
              ? "You're offline."
              : "EVO's AI server can't be reached right now.",
        );
        return;
      }
      let r: PestResult;
      try {
        r = await aiDetectPests(image, crop, lang);
      } catch (e) {
        if (e instanceof ScanError && !e.retake && /reach|busy|too long|limit/i.test(e.message)) {
          saveForLater(e.message);
          return;
        }
        throw e;
      }
      setResult(r);
      if (r.ai && !r.ai.isPlant) return;
      if (!isUsablePestResult(r)) {
        setNotice({ title: 'Please retake the photo', text: r.ai?.photoIssue || 'The photo is not clear enough to see small pests.' });
        return;
      }
      const { top } = assess(r);
      if (top?.pest) {
        setSelected(top.pest.id);
        setFilter(['aphid', 'whitefly', 'thrips', 'mites'].includes(top.pest.id) ? top.pest.id : 'all');
      }
      const id = uid();
      addPestScan(pestRecord(r, id, new Date().toISOString(), crop));
      setRecordId(id);
    } catch (e) {
      if (e instanceof ScanError && e.retake) setNotice({ title: 'Please retake the photo', text: `${e.message} Fill the frame with the leaf, in daylight, and hold the phone steady.` });
      else setNotice({ title: 'Pests not checked', text: e instanceof Error ? e.message : 'The AI could not check this photo.' });
    } finally {
      setBusy(false);
    }
  };

  const { top, level, ratio, aboveET } = assess(result);
  const hasPests = !!top;
  const levelLabel = level === 'none' ? 'None' : cap(level);
  const etPest = top?.pest;
  const pest = PEST_BY_ID[selected];
  const cropName = ai?.cropName || CROPS[crop].name.split(' ')[0];

  const actions = ai
    ? [
        ...ai.cultural,
        ...ai.biological,
        ...(aboveET && ai.chemical ? [`If still needed: ${ai.chemical.activeIngredient}, ${ai.chemical.dosage}${ai.chemical.phiDays ? `, wait ${ai.chemical.phiDays} days before harvest` : ''}${ai.chemical.ppe ? `. Wear ${ai.chemical.ppe.replace(/^wear\s+/i, '').replace(/\.+$/, '')}` : ''}.`] : []),
      ]
    : [aboveET ? 'Start IPM control (ET exceeded).' : 'Monitor twice a week.', 'Use yellow sticky traps to reduce whiteflies.', 'Consider neem-based spray or registered insecticide (see details).'];

  const savedScan = pestScans.find((p) => p.id === recordId);
  const treatmentLink = savedScan && savedScan.counts.length
    ? `/treatment?pestScan=${savedScan.id}`
    : etPest
      ? `/treatment?pest=${etPest.id}`
      : `/assistant?q=${encodeURIComponent(`How do I control ${top?.c.label ?? 'pests'} on my ${cropName.toLowerCase()}?`)}`;

  // history chart from the farmer's real pest scans (oldest → newest)
  const chart = useMemo(() => {
    const recent = pestScans.slice(0, 7).reverse();
    const totals = new Map<string, { pestId: string; sum: number }>();
    for (const r of recent) for (const c of r.counts) totals.set(c.label, { pestId: c.pestId, sum: (totals.get(c.label)?.sum ?? 0) + c.count / r.leaves });
    const keys = [...totals.entries()].sort((a, b) => b[1].sum - a[1].sum).slice(0, 3);
    const data = recent.map((r) => ({
      date: formatDate(r.date),
      ...Object.fromEntries(keys.map(([label]) => [label, round1((r.counts.find((c) => c.label === label)?.count ?? 0) / r.leaves)])),
    }));
    const et = keys.length ? PEST_BY_ID[keys[0][1].pestId]?.thresholdPerLeaf : undefined;
    return { data, keys: keys.map(([label]) => label), et };
  }, [pestScans]);

  const library = useMemo(
    () => PESTS.filter((p) => !query || `${p.name} ${p.scientific}`.toLowerCase().includes(query.toLowerCase())),
    [query],
  );
  const chips = ['all', 'aphid', 'whitefly', 'thrips', 'mites'];
  const styleOf = (pestId: string) => BOX_STYLES[Math.max(0, result?.counts.findIndex((c) => c.pestId === pestId) ?? 0) % BOX_STYLES.length];
  const labelled = new Set<string>();

  return (
    <div className="mx-auto max-w-[1440px]">
      <div className="mb-4 flex items-center gap-4 lg:-mt-[58px] lg:max-w-[45%]">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e6f4e2] text-forest-700">
          <Bug size={25} />
        </span>
        <div>
          <h1 className="text-[20.5px] font-bold leading-tight text-[#123d23] sm:text-[25px]">Pest Identification</h1>
          <p className="text-[13.5px] text-slate-700">Detects and counts pests from your crop image using AI</p>
        </div>
      </div>

      {/* filters */}
      <section className={clsx(card, 'mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3')}>
        <label className="flex items-center gap-3 text-[13.5px] font-semibold text-slate-900">
          Crop
          <select value={crop} onChange={(e) => setCrop(e.target.value as CropId)} className="h-10 w-40 rounded-xl border border-slate-300 bg-white px-3 text-[13.5px] font-normal">
            {PEST_CROPS.map((c) => (
              <option key={c} value={c}>
                {CROPS[c].emoji} {CROPS[c].name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-3 text-[13.5px] font-semibold text-slate-900">
          Pest Type
          <select className="h-10 w-40 rounded-xl border border-slate-300 bg-white px-3 text-[13.5px] font-normal">
            <option>All Pests</option>
            {PESTS.map((p) => (
              <option key={p.id}>{p.name}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-3 text-[13.5px] font-semibold leading-tight text-slate-900">
          Infestation
          <br className="hidden xl:block" /> Level
          <select className="h-10 w-32 rounded-xl border border-slate-300 bg-white px-3 text-[13.5px] font-normal">
            <option>All Levels</option>
            <option>Low</option>
            <option>Medium</option>
            <option>High</option>
          </select>
        </label>
        {pendingCount > 0 && (
          <span title="Photos taken while EVO's AI couldn't be reached. They are checked automatically when it is back." className="flex h-10 items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 text-[13px] font-medium text-amber-800 xl:ml-auto">
            <Clock size={15} /> {pendingCount} photo{pendingCount > 1 ? 's' : ''} waiting
          </span>
        )}
        <span className={clsx('flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-[13.5px] text-slate-800', !pendingCount && 'xl:ml-auto')}>
          <CalendarDays size={15} /> Last 7 Days
        </span>
        <button onClick={() => fileRef.current?.click()} disabled={busy} className="flex h-10 items-center gap-2 rounded-xl bg-[#11683a] px-6 text-[14.5px] font-semibold text-white shadow hover:bg-[#0d5a31] disabled:opacity-60">
          <CloudUpload size={17} /> Analyze Image
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.72fr)_minmax(0,1fr)]">
        {/* left */}
        <div className="space-y-4">
          <div className={clsx('relative overflow-hidden rounded-2xl bg-forest-950 shadow-card', full ? 'fixed inset-4 z-[60]' : 'aspect-[3/2]')}>
            {/* boxes use the photo's own coordinates, so uploads are shown whole in a frame with the photo's shape */}
            <div className="absolute inset-0 grid place-items-center">
              <div
                className="relative"
                style={isSample ? { width: '100%', height: '100%' } : imgAspect > frameAspect ? { width: '100%', aspectRatio: imgAspect } : { height: '100%', aspectRatio: imgAspect }}
              >
              <img
                src={src}
                alt="Crop photo for pest detection"
                className="absolute inset-0 h-full w-full object-cover"
                onLoad={(e) => setImgAspect(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 1.5)}
              />
              {!isSample &&
                result?.detections.map((d, i) => {
                  const s = styleOf(d.pestId);
                  const showTag = !labelled.has(d.pestId);
                  labelled.add(d.pestId);
                  if (d.point)
                    return (
                      <div key={i} className={clsx('absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow', s.tag)} style={{ left: `${d.box[0] * 100}%`, top: `${d.box[1] * 100}%` }}>
                        {showTag && (
                          <span className={clsx('absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-0.5 text-[12px] font-semibold', d.box[1] < 0.08 ? 'top-full mt-1' : 'bottom-full mb-1', s.tag)}>
                            {d.label}
                          </span>
                        )}
                      </div>
                    );
                  return (
                    <div key={i} className={clsx('absolute rounded-md border-[3px]', s.border)} style={{ left: `${d.box[0] * 100}%`, top: `${d.box[1] * 100}%`, width: `${d.box[2] * 100}%`, height: `${d.box[3] * 100}%` }}>
                      {showTag && (
                        <span className={clsx('absolute left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[12px] font-semibold', d.box[1] < 0.08 ? 'top-full mt-1' : '-top-6', s.tag)}>
                          {d.label} ({d.confidence.toFixed(2)})
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-lg bg-black/60 px-3 py-1.5 text-[12px] font-medium text-white">
              <Sparkles size={14} /> {isSample ? 'Sample photo' : 'AI Detection Result'}
            </span>
            <button onClick={() => setFull((f) => !f)} className="absolute right-3 top-3 rounded-lg bg-black/55 p-2 text-white" aria-label="Toggle full screen">
              <Maximize2 size={16} />
            </button>
            {busy && (
              <div className="absolute inset-0 grid place-items-center bg-forest-950/40">
                <div className="absolute inset-x-0 h-1 animate-scan bg-holo-400 shadow-glow" />
                <span className="rounded-full bg-black/60 px-4 py-2 text-sm text-white">Detecting pests…</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
            <Mini icon={<Leaf size={22} />} label="Crop" value={notPlant ? '—' : cropName} />
            <Mini icon={<BugIcon size={22} />} label="Pest Types" value={result && !notPlant ? String(result.counts.length) : '—'} />
            <Mini icon={<ScanLine size={22} />} label="Total Count" value={result && !notPlant ? `${result.counts.some((c) => c.estimate) ? '~' : ''}${result.total}` : '—'} />
            <Mini icon={<Gauge size={22} className="text-[#e8930c]" />} label="Infestation" value={result && !notPlant ? levelLabel : '—'} tone={level === 'high' ? 'text-[#e0483e]' : level === 'medium' ? 'text-[#e8930c]' : 'text-forest-600'} />
          </div>

          {(notice || notPlant) && !busy && (
            <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <Info size={19} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <p className="text-[14.5px] font-semibold text-slate-900">{notPlant ? "This doesn't look like a crop photo" : notice?.title}</p>
                <p className="text-[13.5px] text-slate-800">{notPlant ? 'Take a close, clear photo of the leaves (top and underside) where you see the pests, then try again.' : notice?.text}</p>
              </div>
            </div>
          )}

          <section className={clsx(card, 'p-4')}>
            <h2 className="text-[16px] font-bold text-slate-900">Pest Count per Leaf (Last 7 Scans)</h2>
            {chart.data.length ? (
              <div className="h-[181px]">
                <ResponsiveContainer>
                  <BarChart data={chart.data} margin={{ top: 10, right: 26, left: -14, bottom: 0 }}>
                    <CartesianGrid stroke="#eef2ee" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#334155' }} tickLine={false} axisLine={false} label={{ value: 'Pests / Leaf', angle: -90, position: 'insideLeft', offset: 22, fontSize: 12, fill: '#334155' }} />
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Legend verticalAlign="top" align="center" iconType="circle" wrapperStyle={{ fontSize: 13, paddingBottom: 6 }} />
                    {chart.keys.map((k, i) => (
                      <Bar key={k} dataKey={k} stackId="a" fill={CHART_COLORS[i]} barSize={34} radius={i === chart.keys.length - 1 ? [3, 3, 0, 0] : undefined} />
                    ))}
                    {chart.et !== undefined && <ReferenceLine y={chart.et} stroke="#f57c1f" strokeDasharray="7 5" strokeWidth={2} label={{ value: 'ET', position: 'right', fontSize: 11, fill: '#f57c1f' }} />}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="py-10 text-center text-[13.5px] text-slate-600">Your pest scans will appear here. Tap Analyze Image to check a photo of your crop.</p>
            )}
          </section>
        </div>

        {/* middle */}
        <div className="space-y-4">
          <section className={clsx(card, 'p-4')}>
            <h2 className="mb-3 flex items-center gap-2 text-[16px] font-bold text-slate-900">
              <Bug size={19} className="text-forest-600" /> Detection Summary
            </h2>
            {busy ? (
              <p className="text-sm text-slate-500">Detecting…</p>
            ) : result && !notPlant ? (
              <div className="space-y-2">
                {result.counts.map((c) => (
                  <button key={c.pestId} onClick={() => PEST_BY_ID[c.pestId] && setSelected(c.pestId)} className="flex w-full items-center gap-3 rounded-xl border border-slate-100 p-2 text-left hover:bg-slate-50">
                    {PEST_THUMB[c.pestId] ? (
                      <img src={PEST_THUMB[c.pestId]} alt="" className="h-10 w-10 rounded-lg object-cover" />
                    ) : (
                      <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#eef6ec] text-forest-700">
                        <Bug size={19} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold text-slate-900">{c.label}</span>
                      <span className="text-[13px] text-slate-700">
                        Count: <b>{c.estimate ? `~${c.count}` : c.count}</b>
                        {c.estimate && <span className="text-slate-500"> (estimated)</span>}
                      </span>
                    </span>
                    <span className="rounded-full bg-[#dcf2d6] px-2.5 py-1 text-[13px] font-semibold text-forest-700">{Math.round(c.confidence * 100)}%</span>
                  </button>
                ))}
                {!hasPests && (
                  <p className="flex gap-2 rounded-xl bg-forest-50 p-3 text-[13.5px] font-medium text-forest-800">
                    <ShieldCheck size={17} className="mt-0.5 shrink-0" /> No pests found on this photo.
                    {ai?.damageSigns.length ? ` Damage seen: ${ai.damageSigns.join('; ')}.` : ''}
                  </p>
                )}
                {hasPests && (
                  <div className="flex items-center gap-3 rounded-xl bg-[#eaf6e7] px-3 py-3">
                    <Bug size={20} className="text-forest-700" />
                    <span className="flex-1 text-[14.5px] font-semibold text-slate-900">Total Pests Detected</span>
                    <span className="text-[22px] font-bold text-slate-900">{result.counts.some((c) => c.estimate) ? `~${result.total}` : result.total}</span>
                  </div>
                )}
                {!!ai?.beneficials.length && (
                  <p className="flex gap-2 rounded-xl border border-forest-100 p-3 text-[13px] text-slate-800">
                    <ShieldCheck size={16} className="mt-0.5 shrink-0 text-forest-600" />
                    <span>
                      <b>Helpful insects seen:</b> {ai.beneficials.join('; ')}. Protect them – avoid broad-spectrum sprays.
                    </span>
                  </p>
                )}
                {!!ai?.parasitized && (
                  <p className="flex gap-2 rounded-xl border border-forest-100 bg-forest-50/60 p-3 text-[13px] text-slate-800">
                    <ShieldCheck size={16} className="mt-0.5 shrink-0 text-forest-600" />
                    <span>
                      <b>{ai.parasitized} parasitized pests</b> (brown "mummies") – about {Math.round((ai.parasitized / (ai.parasitized + result.total)) * 100)}% are already killed by
                      parasitic wasps. Natural control is working; spare the wasps.
                    </span>
                  </p>
                )}
                {ai?.summary && <p className="text-[13px] text-slate-700">{ai.summary}</p>}
                {ai?.closeUp && (
                  <p className="text-[11.5px] text-slate-500">
                    Crowded photo – EVO zoomed into 4 parts and put a dot on each live pest it counted. The total is an estimate; for an exact figure, count the pests on 10 leaves and take the average.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-500">Upload a photo to detect pests.</p>
            )}
          </section>

          {result && !busy && hasPests && (
            <section className={clsx(card, 'p-4')}>
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-[16px] font-bold text-slate-900">
                  Infestation Level <Info size={16} className="text-slate-600" />
                </h2>
                <span className={clsx('rounded-full px-3 py-1 text-[13.5px] font-semibold', level === 'high' ? 'bg-red-100 text-red-600' : level === 'medium' ? 'bg-[#fdeaa8] text-[#a86a00]' : 'bg-forest-100 text-forest-700')}>{levelLabel}</span>
              </div>
              {etPest && top && ratio !== null ? (
                <>
                  <div className="relative mt-5">
                    <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
                      <div className="flex-1 bg-[#58c14b]" />
                      <div className="flex-1 bg-[#f5c83b]" />
                      <div className="flex-1 bg-[#f5a524]" />
                      <div className="flex-1 bg-[#f26b3a]" />
                    </div>
                    <div className="absolute -top-3 h-0 w-0 border-x-[9px] border-t-[12px] border-x-transparent border-t-[#f5a524]" style={{ left: `calc(${Math.min(ratio / 3, 1) * 100}% - 9px)` }} />
                  </div>
                  <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-[12px] text-slate-800">
                    <span>
                      {round1(top.perLeaf)} {top.c.label.toLowerCase()} / leaf
                    </span>
                    <span>
                      Economic Threshold (ET): {etPest.thresholdPerLeaf} / leaf
                    </span>
                  </p>
                </>
              ) : (
                <p className="mt-3 text-[12.5px] text-slate-700">This pest isn't in EVO's threshold table, so the level is the AI's estimate from the photo.</p>
              )}
              <p className={clsx('mt-3 flex gap-2 rounded-xl p-3 text-[13px] font-medium', aboveET ? 'bg-[#fff1d6] text-slate-900' : 'bg-forest-50 text-forest-800')}>
                <Plus size={15} className="mt-0.5 shrink-0 rounded-full bg-[#f5a524] p-0.5 text-white" />
                {aboveET
                  ? ratio !== null
                    ? `Above economic threshold (${Math.round(ratio * 100)}%). Control action is recommended.`
                    : 'Heavy infestation. Control action is recommended.'
                  : 'Below the economic threshold. Keep monitoring; no chemical spray needed yet.'}
              </p>
            </section>
          )}

          {result && !busy && !notPlant && (hasPests || isSample) && (
            <section className={clsx(card, 'p-4')}>
              <h2 className="flex items-center gap-2 text-[16px] font-bold text-slate-900">
                <Leaf size={19} className="text-forest-600" /> Recommended Action
              </h2>
              <ul className="mt-3 space-y-2 text-[13.5px] text-slate-900">
                {actions.slice(0, 6).map((s) => (
                  <li key={s} className="flex gap-2">
                    <Check size={15} className="mt-0.5 shrink-0 text-forest-600" strokeWidth={3} /> {s}
                  </li>
                ))}
                {ai?.consultOfficer && (
                  <li className="flex gap-2 font-medium text-[#a86a00]">
                    <Info size={15} className="mt-0.5 shrink-0" /> Show this to your local Agriculture Instructor.
                  </li>
                )}
              </ul>
              <button onClick={() => navigate(treatmentLink)} className="mx-auto mt-4 flex h-10 w-[85%] items-center justify-center gap-2 rounded-xl bg-[#11683a] text-[14.5px] font-semibold text-white hover:bg-[#0d5a31]">
                {savedScan && savedScan.counts.length ? (savedScan.counts.length > 1 ? `Treatment Plan for ${savedScan.counts.length} Pests` : 'View Treatment Plan') : etPest ? 'View Treatment Plan' : 'Ask EVO how to control it'} <ChevronRight size={15} />
              </button>
              {isSample && <p className="mt-2 text-center text-[11px] text-slate-500">Sample photo with example results. Tap Analyze Image to check your own crop.</p>}
              {ai && <p className="mt-2 text-center text-[11px] text-slate-500">Detected by EVO AI. Counts from a photo are estimates – check a few leaves by hand before spraying.</p>}
            </section>
          )}
        </div>

        {/* library */}
        <section className={clsx(card, 'p-4')}>
          <h2 className="flex items-center gap-2 text-[18.5px] font-bold text-slate-900">
            <BookOpen size={20} className="text-forest-600" /> Pest Library
          </h2>
          <div className="relative mt-3">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search pests (e.g., Aphid, Whitefly)" className="h-10 w-full rounded-xl border border-slate-300 pl-10 pr-3 text-[13.5px] outline-none focus:border-forest-400" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((c) => (
              <button
                key={c}
                onClick={() => {
                  setFilter(c);
                  if (c !== 'all') setSelected(c);
                }}
                className={clsx('rounded-full px-4 py-1.5 text-[13px] font-medium', filter === c ? 'bg-[#11683a] text-white' : 'bg-[#eef3ec] text-slate-800 hover:bg-[#e2ebdf]')}
              >
                {c === 'all' ? 'All' : c === 'mites' ? 'Mites' : `${PEST_BY_ID[c].name}${c === 'thrips' ? '' : 's'}`.replace('Whiteflys', 'Whiteflies')}
              </button>
            ))}
          </div>
          {query && (
            <ul className="mt-2 rounded-xl border border-slate-100">
              {library.map((p) => (
                <li key={p.id}>
                  <button onClick={() => (setSelected(p.id), setQuery(''))} className="w-full px-3 py-1.5 text-left text-[13px] hover:bg-slate-50">
                    {p.name} <i className="text-slate-500">({p.scientific})</i>
                  </button>
                </li>
              ))}
              {!library.length && <li className="px-3 py-1.5 text-[13px] text-slate-500">No match</li>}
            </ul>
          )}

          <div className="mt-3 grid grid-cols-3 border-b border-slate-200 text-[13.5px]">
            {(
              [
                ['details', 'Details'],
                ['life', 'Life Cycle'],
                ['manage', 'Management'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={clsx('-mb-px border-b-[3px] py-2.5 font-semibold', tab === id ? 'border-forest-600 text-slate-900' : 'border-transparent text-slate-600')}>
                {label}
              </button>
            ))}
          </div>

          {pest && (
            <div className="mt-3 space-y-2">
              <div className="flex gap-3">
                {selected === 'aphid' ? <img src={IMG.aphid} alt="" className="h-[76px] w-[96px] shrink-0 rounded-xl object-cover" /> : <span className="grid h-[76px] w-[96px] shrink-0 place-items-center rounded-xl bg-[#eef6ec] text-2xl">🐛</span>}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <h3 className="text-[17.5px] font-bold text-slate-900">{pest.name}</h3>
                    <span className="rounded-full bg-[#fdeccf] px-2.5 py-0.5 text-[12.5px] font-semibold text-[#a8650a]">{pest.group.split(' / ')[0]}</span>
                  </div>
                  <p className="text-[13px] italic text-slate-700">{pest.scientific}</p>
                  <p className="mt-1 text-[12.5px] leading-snug text-slate-800">{pest.description}</p>
                </div>
              </div>
              {tab === 'details' && (
                <>
                  <Fact icon={<Sprout size={19} />} title="Life Cycle" text={pest.lifeCycle} />
                  <Fact icon={<Leaf size={19} />} title="Damage Symptoms" text={pest.damage} />
                  <Fact icon={<CalendarDays size={19} />} title="Active Season" text={pest.season} />
                </>
              )}
              {tab === 'life' && <Fact icon={<Sprout size={19} />} title="Life Cycle" text={pest.lifeCycle} />}
              {tab === 'manage' && (
                <>
                  {pest.ipm.map((s) => (
                    <Fact key={s} icon={<Check size={19} />} title="IPM" text={s} />
                  ))}
                  {pest.chemical && <Fact icon={<Plus size={19} />} title="Chemical (if ET exceeded)" text={`${pest.chemical.activeIngredient} ${pest.chemical.formulation}, ${pest.chemical.dosageText}. PHI ${pest.chemical.phiDays} days.`} />}
                </>
              )}
              <div className="flex gap-3 rounded-xl border border-slate-100 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eef6ec] text-forest-600">
                  <Bug size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-slate-900">Natural Enemies</p>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {pest.enemies.map((e) => (
                      <figure key={e.name} className="text-center">
                        {ENEMY_PHOTO[e.name] ? <img src={ENEMY_PHOTO[e.name]} alt={e.name} className="h-[57px] w-full rounded-lg object-cover" /> : <span className="grid h-[57px] place-items-center rounded-lg bg-[#eef6ec] text-2xl">{e.emoji}</span>}
                        <figcaption className="mt-1 text-[11.5px] font-medium leading-tight text-slate-800">{e.name}</figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Mini({ label, value, icon, tone = 'text-slate-900' }: { label: string; value: string; icon: React.ReactNode; tone?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-2xl border border-[#e7eee4] bg-[#f5f9f3] px-3 py-3">
      <span className="text-forest-600">{icon}</span>
      <div className="min-w-0">
        <p className="text-[12px] text-slate-700">{label}</p>
        <p className={clsx('truncate text-[17px] font-bold leading-tight', tone)}>{value}</p>
      </div>
    </div>
  );
}

function Fact({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-3 rounded-xl border border-slate-100 p-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#eef6ec] text-forest-600">{icon}</span>
      <div>
        <p className="text-[13.5px] font-semibold text-slate-900">{title}</p>
        <p className="text-[12.5px] leading-snug text-slate-800">{text}</p>
      </div>
    </div>
  );
}
