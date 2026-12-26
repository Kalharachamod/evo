import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CalendarDays,
  CalendarPlus,
  Camera,
  CheckCircle2,
  ChevronRight,
  CloudUpload,
  FlaskConical,
  FolderOpen,
  History,
  Info,
  Layers,
  Leaf,
  LayoutGrid,
  RefreshCw,
  ScanLine,
  Sprout,
  Target,
  TrendingUp,
  Volume2,
  Bug,
  Square,
} from 'lucide-react';
import { scanImage } from '@/components/ui';
import { aiStatus, type AiStatus } from '@/features/assistant/brain';
import { aiDiagnose, ScanError } from '@/lib/aiScan';
import { scanLink, scanTitle } from '@/lib/scanInfo';
import { BeforeAfter } from './BeforeAfter';
import { CameraModal } from './CameraModal';
import { analyzeCropImage, toJpegDataUrl, type AnalysisResult } from '@/lib/analysis';
import { useAppStore } from '@/store/useAppStore';
import { useToast } from '@/components/Toast';
import { useSpeech } from '@/lib/speech';
import { CROPS } from '@/data/crops';
import { DISEASE_BY_ID } from '@/data/diseases';
import { getFields } from '@/lib/farm';
import { CROP_PHOTO, IMG } from '@/data/assets';
import { formatDate, formatTime } from '@/lib/format';
import type { CropId, Severity } from '@/types';

const MAIN_CROPS: CropId[] = ['tomato', 'paddy', 'chili', 'banana'];
const MORE_CROPS: CropId[] = ['potato'];

const SEV_TEXT: Record<Severity, string> = { none: 'text-forest-600', low: 'text-forest-600', medium: 'text-[#e8930c]', high: 'text-[#e0483e]' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function CropAnalysisPage() {
  const navigate = useNavigate();
  const scans = useAppStore((s) => s.scans);
  const addScan = useAppStore((s) => s.addScan);
  const addTask = useAppStore((s) => s.addTask);
  const toast = useToast((s) => s.show);
  const { speak, stopSpeaking, speaking } = useSpeech();

  const [src, setSrc] = useState<string | null>(IMG.sampleLeaf);
  const [crop, setCrop] = useState<CropId>('tomato');
  const [showMore, setShowMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [camera, setCamera] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [aiNote, setAiNote] = useState('');
  const [retake, setRetake] = useState(''); // set when the photo must be taken again (too small, unreadable)
  const [ai, setAi] = useState<AiStatus>('offline');
  const lang = useAppStore((s) => s.lang);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    aiStatus().then(setAi);
  }, []);

  /**
   * 1. Measure the photo in the browser (heat-map, affected area, quality, plant check).
   * 2. If it's a plant and the AI server is online, the AI identifies the crop and the problem.
   * Nothing is guessed: without the AI the result says "not diagnosed".
   */
  const run = useCallback(
    async (url: string, c: CropId, save: boolean, knownDiseaseId?: string) => {
      setBusy(true);
      setError('');
      setAiNote('');
      setRetake('');
      let mustRetake = false;
      try {
        const r = await analyzeCropImage(url, c, 'leaf', knownDiseaseId);
        if (r.isPlant && !knownDiseaseId) {
          const status = await aiStatus();
          setAi(status);
          if (status === 'online') {
            try {
              const diagnosis = await aiDiagnose(await toJpegDataUrl(url), c, lang);
              Object.assign(r.scan, diagnosis);
              r.demo = false;
              if (diagnosis.status === 'not_plant') r.isPlant = false;
            } catch (e) {
              if (e instanceof ScanError && e.retake) {
                mustRetake = true;
                setRetake(e.message);
              } else setAiNote(e instanceof Error ? e.message : 'The AI could not analyse this photo.');
            }
          } else {
            setAiNote(
              status === 'no-key'
                ? 'The AI server has no API key yet, so EVO can only measure the photo. Add your free GEMINI_API_KEY in services/api/.env for a real diagnosis.'
                : "EVO's AI server is not running, so EVO can only measure the photo. Start it (services/api/start.ps1) for a real diagnosis.",
            );
          }
        }
        // the scan counts towards the farmer's field of this crop (its health history)
        r.scan.fieldId = getFields().find((f) => f.crop === r.scan.crop)?.id;
        setResult(r);
        if (save && r.isPlant && !mustRetake) addScan(r.scan);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Analysis failed.');
      } finally {
        setBusy(false);
      }
    },
    [addScan, lang],
  );

  // show the reference sample (a known early-blight photo) already analysed, like the design – not saved to history
  useEffect(() => {
    run(IMG.sampleLeaf, 'tomato', false, 'tomato-early-blight');
  }, [run]);

  const startImage = (url: string) => {
    setSrc(url);
    setResult(null);
    run(url, crop, true);
  };

  const onFile = (file?: File) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return setError('Please choose a JPG, PNG or WebP image.');
    if (file.size > 10 * 1024 * 1024) return setError('Image is larger than 10 MB.');
    startImage(URL.createObjectURL(file));
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    onFile(e.dataTransfer.files?.[0]);
  };

  // ---- view model: AI diagnosis when present, else the known reference entry
  const scan = result?.scan;
  const known = scan ? DISEASE_BY_ID[scan.diseaseId] : undefined;
  const notPlant = !!result && !result.isPlant;
  const mustRetake = !!retake && !notPlant;
  const undiagnosed = scan?.status === 'undiagnosed' && !mustRetake;
  const healthy = scan?.status === 'healthy';
  const uncertain = scan?.status === 'uncertain';
  const title = mustRetake ? 'Retake photo' : scan ? scanTitle(scan) : '—';
  const scientific = scan?.ai?.scientific || known?.scientific || '';
  const description = scan?.ai?.description || known?.description || '';
  const cultural = scan?.ai ? scan.ai.cultural : known?.cultural ?? [];
  const biological = scan?.ai ? scan.ai.biological : known?.biological ?? [];
  const chemicalLines = scan?.ai
    ? scan.ai.chemical
      ? [`Active ingredient: ${scan.ai.chemical.activeIngredient}`, `Dosage: ${scan.ai.chemical.dosage}`, scan.ai.chemical.phiDays ? `Pre-harvest interval (PHI): ${scan.ai.chemical.phiDays} days` : '', scan.ai.chemical.ppe ? `Wear: ${scan.ai.chemical.ppe}` : ''].filter(Boolean)
      : ['No chemical needed at this stage.']
    : known?.chemical
      ? [`Active ingredient: ${known.chemical.activeIngredient} ${known.chemical.formulation}`, `Dosage: ${known.chemical.dosageText}`, known.chemical.sprayInterval ? `Spray interval: ${known.chemical.sprayInterval}` : '', `Pre-harvest interval (PHI): ${known.chemical.phiDays} days`].filter(Boolean)
      : ['Ask an agriculture officer for a registered product.'];
  const hasPlan = !!scan && !notPlant && !undiagnosed && !mustRetake && !healthy && (cultural.length > 0 || biological.length > 0);
  const confidenceText = !scan || notPlant || undiagnosed || mustRetake ? '—' : scan.ai ? `${Math.round(scan.confidence * 100)}%` : known ? 'Reference' : '—';
  const cropLabel = notPlant ? '—' : scan?.ai?.cropName || CROPS[scan?.crop ?? crop].name.split(' (')[0];

  const createTask = () => {
    if (!scan || !hasPlan) return;
    const due = new Date(Date.now() + 86_400_000);
    due.setHours(7, 0, 0, 0);
    addTask({ title: `Treat ${title} (${CROPS[scan.crop].name.split(' ')[0]})`, fieldId: scan.fieldId, due: due.toISOString(), priority: scan.severity === 'high' ? 'high' : 'medium', kind: 'spray' });
    toast('Task added for tomorrow, 7:00 AM');
  };

  const track = () => {
    if (!scan) return;
    if (!scans.some((s) => s.id === scan.id)) addScan(scan);
    toast('Scan saved to My Farm');
  };

  const summary = scan?.ai?.summary || (scan && known ? (healthy ? `Your ${CROPS[scan.crop].name.toLowerCase()} looks healthy.` : `This looks like ${known.name} on your ${CROPS[scan.crop].name.toLowerCase()}. ${known.description}`) : '');

  return (
    <div className="mx-auto max-w-[1420px]">
      <div className="mb-5 flex items-center gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-forest-600">
          <Camera size={37} strokeWidth={1.8} />
        </span>
        <div>
          <h1 className="text-[20.5px] font-bold leading-tight text-[#123d23] sm:text-[25px]">Crop Image Analysis</h1>
          <p className="text-[13.5px] text-slate-700 sm:text-[15.5px]">Detect crop, diseases, and pests from a photo using AI</p>
          <span className={clsx('mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium', ai === 'online' ? 'bg-forest-50 text-forest-700' : 'bg-amber-50 text-amber-700')}>
            <span className={clsx('h-2 w-2 rounded-full', ai === 'online' ? 'bg-forest-500' : 'bg-amber-500')} />
            {ai === 'online' ? 'AI diagnosis on' : ai === 'no-key' ? 'AI diagnosis off – API key missing' : 'AI diagnosis off – measuring only'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,280px)_minmax(0,1fr)_minmax(0,300px)] 2xl:grid-cols-[minmax(0,320px)_minmax(0,1fr)_minmax(0,330px)]">
        {/* ---------- upload ---------- */}
        <section className="flex flex-col rounded-2xl border border-[#e7eee4] bg-white/95 p-5 shadow-card">
          <h2 className="text-[17px] font-bold text-slate-900">Upload or Capture Crop Image</h2>
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={clsx(
              'mt-4 flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed px-4 py-7 text-center transition',
              dragOver ? 'border-forest-500 bg-forest-50' : 'border-[#9fd29b] bg-[#fbfdfa] hover:bg-forest-50/60',
            )}
          >
            <CloudUpload size={48} strokeWidth={1.6} className="text-forest-600" />
            <span className="mt-3 text-[15.5px] font-semibold text-slate-900">Drag & drop an image here</span>
            <span className="text-[13px] text-slate-700">or click to browse</span>
            <span className="mt-4 flex gap-2">
              {['JPG', 'PNG', 'WebP'].map((f) => (
                <span key={f} className="rounded-full bg-[#eef3ec] px-3 py-1 text-[12.5px] font-medium text-slate-700">
                  {f}
                </span>
              ))}
            </span>
            <span className="mt-3 text-[12.5px] text-slate-700">Max size: 10 MB</span>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>

          <button onClick={() => fileRef.current?.click()} className="mt-5 flex h-10 items-center justify-center gap-2 rounded-xl border border-forest-500 bg-white text-[14.5px] font-semibold text-forest-700 hover:bg-forest-50">
            <FolderOpen size={17} /> Browse File
          </button>
          <button onClick={() => setCamera(true)} className="mt-3 flex h-10 items-center justify-center gap-2 rounded-xl bg-[#f57c1f] text-[14.5px] font-semibold text-white shadow hover:bg-[#ec6f12]">
            <Camera size={17} /> Capture with Camera
          </button>

          <p className="mt-5 flex items-center gap-3 text-[12.5px] text-slate-700">
            <span className="h-px flex-1 bg-slate-200" /> Supported <span className="h-px flex-1 bg-slate-200" />
          </p>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {[...MAIN_CROPS, ...(showMore ? MORE_CROPS : [])].map((c) => (
              <button
                key={c}
                onClick={() => setCrop(c)}
                aria-pressed={crop === c}
                className={clsx(
                  'flex flex-col items-center gap-1 rounded-xl border py-2 text-[12px] font-medium transition',
                  crop === c ? 'border-[#f57c1f] bg-[#fff4ea] text-slate-900 shadow-sm' : 'border-slate-200 text-slate-700 hover:bg-slate-50',
                )}
              >
                <span className="text-[20px] leading-none">{CROPS[c].emoji}</span>
                {CROPS[c].name.split(' ')[0]}
              </button>
            ))}
            {!showMore && (
              <button onClick={() => setShowMore(true)} className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 py-2 text-[12px] font-medium text-slate-700 hover:bg-slate-50">
                <LayoutGrid size={19} className="text-forest-600" /> More
              </button>
            )}
          </div>

          <div className="flex-1" />
          <button
            onClick={() => {
              setSrc(null);
              setResult(null);
              setError('');
              fileRef.current?.click();
            }}
            className="mt-6 flex h-12 items-center justify-center gap-2 rounded-xl bg-[#f57c1f] text-[16px] font-semibold text-white shadow hover:bg-[#ec6f12]"
          >
            <RefreshCw size={19} /> Scan New Crop
          </button>
        </section>

        {/* ---------- result ---------- */}
        <section className="rounded-2xl border border-[#e7eee4] bg-white/95 p-4 shadow-card">
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:grid-cols-1 2xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            {src ? (
              <BeforeAfter before={result?.original ?? src} after={result?.heatmap} analysing={busy} />
            ) : (
              <button onClick={() => fileRef.current?.click()} className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-slate-200 text-slate-500">
                <span>
                  <CloudUpload size={34} className="mx-auto mb-2 text-forest-500" />
                  Upload or capture a crop photo
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 content-start gap-2.5 xl:grid-cols-3 2xl:grid-cols-2">
              <Tile className="col-span-2 xl:col-span-1 2xl:col-span-2">
                <img src={CROP_PHOTO[scan?.crop ?? crop] ?? IMG.detectedTomato} alt="" className="h-12 w-12 rounded-xl object-cover" />
                <div>
                  <p className="text-[12px] text-slate-700">Detected Crop</p>
                  <p className="truncate text-[18.5px] font-bold text-slate-900">{busy ? '…' : cropLabel}</p>
                </div>
              </Tile>
              <Tile className="col-span-2 xl:col-span-1 2xl:col-span-2">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-forest-600 text-white">
                  <Leaf size={23} />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] text-slate-700">Diagnosis</p>
                  <p className={clsx('truncate font-bold leading-tight', notPlant || undiagnosed || mustRetake ?'text-[15px] text-amber-700' : 'text-[18.5px] text-slate-900')} title={title}>
                    {busy ? 'Analysing…' : title}
                  </p>
                  {!busy && scientific && !healthy && !notPlant && <p className="truncate text-[12px] italic text-slate-700">({scientific})</p>}
                </div>
              </Tile>
              <Tile>
                <Target size={23} className="shrink-0 text-forest-600" />
                <div>
                  <p className="text-[12px] text-slate-700">Confidence</p>
                  <p className={clsx('font-bold text-forest-700', confidenceText === 'Reference' ? 'text-[15px]' : 'text-[20px]')}>{busy ? '…' : confidenceText}</p>
                </div>
              </Tile>
              <Tile>
                <Layers size={23} className="shrink-0 text-[#e8930c]" />
                <div>
                  <p className="text-[12px] text-slate-700">Severity</p>
                  <p className={clsx('w-fit rounded-lg px-2 text-[14.5px] font-bold', scan?.severity === 'high' ? 'bg-red-50 text-[#e0483e]' : scan?.severity === 'medium' ? 'bg-[#fff1d6] text-[#e8930c]' : 'bg-forest-50 text-forest-700')}>
                    {scan && !mustRetake ? (scan.severity === 'none' ? 'None' : cap(scan.severity)) : '—'}
                  </p>
                  {scan && !notPlant && !mustRetake && <p className="text-[11.5px] text-slate-600">(≈ {scan.affectedPct}% affected{undiagnosed ? ', measured' : ''})</p>}
                </div>
              </Tile>
              <Tile>
                <ScanLine size={23} className="shrink-0 text-slate-700" />
                <div>
                  <p className="text-[12px] text-slate-700">Affected Area</p>
                  <p className="text-[20px] font-bold text-slate-900">{scan && !mustRetake ? `${scan.affectedPct}%` : '—'}</p>
                </div>
              </Tile>
              <Tile>
                <CheckCircle2 size={23} className={clsx('shrink-0', scan?.quality === 'poor' ? 'fill-amber-500 text-white' : 'fill-forest-600 text-white')} />
                <div>
                  <p className="text-[12px] text-slate-700">Image Quality</p>
                  <p className="text-[18.5px] font-bold capitalize text-slate-900">{scan?.quality ?? '—'}</p>
                </div>
              </Tile>
            </div>
          </div>
          {error && <p className="mt-2 text-sm text-red-600">{error}</p>}

          {scan && !busy && notPlant && (
            <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <Info size={19} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <p className="text-[14.5px] font-semibold text-slate-900">This doesn't look like a crop photo</p>
                <p className="text-[13.5px] text-slate-800">Take a close, clear photo of one leaf, stem or fruit in daylight, then try again. It was not saved to your history.</p>
              </div>
            </div>
          )}

          {scan && !busy && mustRetake && (
            <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <Info size={19} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <p className="text-[14.5px] font-semibold text-slate-900">Please retake the photo</p>
                <p className="text-[13.5px] text-slate-800">{retake} Fill the frame with one leaf, in daylight, and hold the phone steady. It was not saved to your history.</p>
              </div>
            </div>
          )}

          {scan && !busy && undiagnosed && (
            <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
              <Info size={19} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <p className="text-[14.5px] font-semibold text-slate-900">Measured, but not diagnosed</p>
                <p className="text-[13.5px] text-slate-800">
                  EVO measured the damaged area ({scan.affectedPct}%) and photo quality. {aiNote || 'Connect the AI server to identify the disease or pest.'}
                </p>
              </div>
            </div>
          )}

          {scan && !busy && !notPlant && !undiagnosed && !mustRetake && (
            <>
              <div className="mt-4 flex gap-3 rounded-xl bg-[#eef6ec] px-4 py-3">
                <Info size={19} className="mt-0.5 shrink-0 text-slate-800" />
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold text-slate-900">{healthy ? 'Healthy crop' : uncertain ? 'Not sure yet' : `What is ${title}?`}</p>
                  <p className="text-[13.5px] text-slate-800">{description}</p>
                  {scan.ai?.photoIssue && <p className="mt-1 text-[13px] font-medium text-amber-700">📷 {scan.ai.photoIssue}</p>}
                  {scan.ai && scan.ai.signs.length > 0 && (
                    <p className="mt-1 text-[12.5px] text-slate-700">
                      <b>Signs seen:</b> {scan.ai.signs.join('; ')}
                    </p>
                  )}
                  {scan.ai && scan.ai.alternatives.length > 0 && (
                    <p className="mt-1 text-[12.5px] text-slate-700">
                      <b>Could also be:</b> {scan.ai.alternatives.join(', ')}
                    </p>
                  )}
                  {scan.ai?.consultOfficer && <p className="mt-1 text-[12.5px] font-medium text-[#c0362c]">⚠ Please also show this to your local Agriculture Instructor.</p>}
                </div>
                <button onClick={() => (speaking ? stopSpeaking() : speak(summary))} className="h-fit rounded-full bg-white p-2 text-forest-700 shadow-sm" aria-label={speaking ? 'Stop reading' : 'Read aloud'}>
                  {speaking ? <Square size={15} /> : <Volume2 size={15} />}
                </button>
              </div>

              {hasPlan && (
                <>
                  <h3 className="mt-4 flex items-center gap-2 text-[16px] font-bold text-slate-900">
                    <Leaf size={19} className="fill-forest-600 text-forest-600" /> Next Steps – Treatment Recommendation (IPM First)
                  </h3>
                  <div className="mt-3 grid gap-2 md:grid-cols-3 xl:grid-cols-1 2xl:grid-cols-3">
                    <StepCol n={1} icon={<Sprout size={19} />} title="Cultural & Mechanical" items={cultural.slice(0, 4)} />
                    <StepCol n={2} icon={<Bug size={19} />} title="Biological Control" items={biological.length ? biological.slice(0, 3) : ['Not needed for this problem.']} />
                    <StepCol n={3} orange icon={<FlaskConical size={19} />} title="Chemical Control" sub="(if needed)" items={chemicalLines} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
                    <Action icon={<CalendarPlus size={20} />} title="Create Task" sub="(Add to schedule)" onClick={createTask} />
                    {known ? (
                      <>
                        <Action icon={<Calculator size={20} />} title="Spray Calculator" sub="(Get mix amount)" onClick={() => navigate(`/treatment?disease=${known.id}${scans.some((s) => s.id === scan.id) ? `&scan=${scan.id}` : ''}#spray`)} />
                        <Action icon={<BookOpen size={20} />} title="View Disease Guide" sub="(Symptoms & management)" onClick={() => navigate(`/treatment?disease=${known.id}`)} />
                      </>
                    ) : (
                      <>
                        <Action icon={<Calculator size={20} />} title="Spray Calculator" sub="(Get mix amount)" onClick={() => navigate('/treatment#spray')} />
                        <Action icon={<BookOpen size={20} />} title="Ask EVO" sub="(More about this problem)" onClick={() => navigate(scanLink(scan))} />
                      </>
                    )}
                    <Action icon={<TrendingUp size={20} />} title="Track in My Farm" sub="(Save this scan)" onClick={track} />
                  </div>
                </>
              )}
              <p className="mt-3 text-[11.5px] text-slate-500">
                {scan.ai
                  ? 'Diagnosed by EVO AI from your photo. AI can make mistakes – confirm serious problems with your Agriculture Instructor before spraying.'
                  : 'Reference photo of early blight (Bugwood.org, CC BY 3.0). Upload your own photo for an AI diagnosis.'}
              </p>
            </>
          )}
          {scan && !busy && aiNote && !undiagnosed && <p className="mt-2 text-[12.5px] text-amber-700">{aiNote}</p>}
        </section>

        {/* ---------- history ---------- */}
        <section className="rounded-2xl border border-[#e7eee4] bg-white/95 p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[17px] font-bold text-slate-900">
              <History size={19} className="text-forest-700" /> Analysis History
            </h2>
            <Link to="/scan" className="text-[13.5px] font-medium text-forest-700">
              View All
            </Link>
          </div>
          <ul className="space-y-2">
            {scans.slice(0, 5).map((s, i) => {
              return (
                <li key={s.id}>
                  <Link
                    to={scanLink(s)}
                    className={clsx('flex items-center gap-3 rounded-xl border p-2', i === 0 ? 'border-[#f5a35c] bg-[#fff8f1] shadow-sm' : 'border-transparent hover:bg-slate-50')}
                  >
                    <img src={scanImage(s)} alt="" className="h-[60px] w-[60px] shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold text-slate-900">
                        {CROPS[s.crop].name.split(' ')[0]} – {scanTitle(s)}
                      </p>
                      <p className="text-[12.5px] text-slate-700">
                        {s.confidence ? `${Math.round(s.confidence * 100)}%` : '—'} •{' '}
                        <span className={clsx('font-medium', SEV_TEXT[s.severity])}>{s.severity === 'none' ? 'No disease' : `${cap(s.severity)} (${s.affectedPct}%)`}</span>
                      </p>
                      <p className="mt-0.5 flex items-center gap-1 text-[12px] text-slate-600">
                        <CalendarDays size={13} /> {formatDate(s.createdAt, { month: 'short', day: 'numeric', year: 'numeric' })} • {formatTime(s.createdAt)}
                      </p>
                    </div>
                    <ChevronRight size={15} className="shrink-0 text-slate-600" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
            <Stat icon={<BarChart3 size={20} />} label="Total Scans" value={scans.length} />
            <Stat icon={<Leaf size={20} />} label="Diseases Detected" value={scans.filter((s) => s.severity !== 'none').length} />
            <Stat icon={<Target size={20} />} label="Healthy Scans" value={scans.filter((s) => s.severity === 'none').length} />
          </div>
        </section>
      </div>

      {camera && (
        <CameraModal
          onClose={() => setCamera(false)}
          onCapture={(url) => {
            setCamera(false);
            startImage(url);
          }}
        />
      )}
    </div>
  );
}

function Tile({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={clsx('flex items-center gap-3 rounded-xl border border-slate-100 bg-white px-3 py-2.5 shadow-sm', className)}>{children}</div>;
}

function StepCol({ n, icon, title, sub, items, orange }: { n: number; icon: React.ReactNode; title: string; sub?: string; items: string[]; orange?: boolean }) {
  return (
    <div className={clsx('rounded-xl p-3', orange ? 'bg-[#fff1ec]' : 'bg-[#f7faf6]')}>
      <div className="flex items-start gap-2">
        <span className={clsx('grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white', orange ? 'bg-[#f57c1f]' : 'bg-forest-600')}>{n}</span>
        <span className={orange ? 'text-[#e0483e]' : 'text-forest-600'}>{icon}</span>
        <p className={clsx('text-[13.5px] font-semibold leading-tight', orange ? 'text-[#e0483e]' : 'text-slate-900')}>
          {title}
          {sub && <span className="block text-[12px] font-medium">{sub}</span>}
        </p>
      </div>
      <ul className="mt-2 space-y-1 pl-1 text-[12.5px] leading-snug text-slate-800">
        {items.map((i) => (
          <li key={i} className="flex gap-1.5">
            <span>•</span>
            <span>{i}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Action({ icon, title, sub, onClick }: { icon: React.ReactNode; title: string; sub: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left hover:border-forest-300 hover:bg-forest-50/50">
      <span className="text-forest-700">{icon}</span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-slate-900">{title}</span>
        <span className="block truncate text-[11.5px] text-slate-600">{sub}</span>
      </span>
    </button>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div>
      <span className="mx-auto block w-fit text-forest-600">{icon}</span>
      <p className="mt-1 text-[12px] text-slate-700">{label}</p>
      <p className="text-[20px] font-bold text-slate-900">{value}</p>
    </div>
  );
}
