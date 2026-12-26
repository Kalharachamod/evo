import { useMemo, useState, type FormEvent } from 'react';
import { CropThumb } from '@/components/CropThumb';
import { Link, useSearchParams } from 'react-router-dom';
import { clsx } from 'clsx';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  CloudSun,
  Droplet,
  Droplets,
  Leaf,
  MapPin,
  Plus,
  Sprout,
  TriangleAlert,
  Wind,
  Map as MapIcon,
  Coins,
  Waves,
  Sun,
  Bug,
  Navigation,
  Trash2,
  Camera,
  X,
  LocateFixed,
} from 'lucide-react';
import { FarmMap } from './FarmMap';
import { useAppStore, uid } from '@/store/useAppStore';
import { useToast } from '@/components/Toast';
import { CROPS } from '@/data/crops';
import { IMG } from '@/data/assets';
import { dayDiff, formatDate } from '@/lib/format';
import { cropName, fieldOf, nextCode, useCurrency, useFields, useRiskAlerts } from '@/lib/farm';
import type { CropId, Expense, Field } from '@/types';

const EXPENSE_COLORS: Record<string, string> = {
  Fertilizer: '#2f9e44',
  Pesticide: '#e5484d',
  Labour: '#f5a524',
  Irrigation: '#3b82f6',
  Seeds: '#8b5cf6',
  Other: '#9ca3af',
};
const STATUS_CHIP: Record<Field['status'], string> = {
  healthy: 'bg-[#cdeec5] text-forest-800',
  monitoring: 'bg-slate-100 text-slate-700',
  'medium-risk': 'bg-[#fbd2cc] text-[#b42318]',
  attention: 'bg-[#fbd2cc] text-[#b42318]',
};
const SOILS = ['Clay loam', 'Sandy loam', 'Loam', 'Clay', 'Sandy', 'Reddish brown earth', 'Red yellow podzolic', 'Alluvial', 'Not sure'];
const WATERING = ['Rain-fed', 'Canal (flood irrigation)', 'Drip', 'Sprinkler', 'Hose / bucket', 'Well & pump'];

const card = 'rounded-2xl border border-[#e7eee4] bg-white/95 p-4 shadow-card';
const h2 = 'flex min-w-0 items-center gap-2.5 text-[15.5px] font-bold leading-tight text-slate-900';
const input = 'h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-[13.5px] outline-none focus:border-forest-500 focus:ring-2 focus:ring-forest-100';
const today = () => new Date().toISOString().slice(0, 10);

export function MyFarmPage() {
  const [params, setParams] = useSearchParams();
  const fields = useFields();
  const tasks = useAppStore((s) => s.tasks);
  const profile = useAppStore((s) => s.profile);
  const alerts = useRiskAlerts();
  const [adding, setAdding] = useState(false);
  const field = fieldOf(fields, params.get('field') ?? undefined) ?? fields[0];
  const select = (id: string) => setParams({ field: id }, { replace: true });
  const totalArea = fields.reduce((a, f) => a + f.area, 0);
  const crops = [...new Set(fields.map((f) => f.crop))];

  return (
    <div className="mx-auto max-w-[1440px]">
      <div className="mb-4 lg:-mt-[58px] lg:max-w-[40%]">
        <h1 className="text-[22px] font-bold leading-tight text-[#123d23] sm:text-[25px]">My Farm</h1>
        <p className="text-[13.5px] text-slate-700">Manage your fields, crops, tasks, resources and performance</p>
      </div>

      {/* summary strip */}
      <section className="mb-4 grid grid-cols-2 gap-4 rounded-2xl border border-[#e7eee4] bg-white/95 px-4 py-3 shadow-card sm:grid-cols-3 xl:grid-cols-[1.25fr_1fr_0.8fr_1.4fr_0.9fr_0.8fr] xl:divide-x xl:divide-slate-200">
        <Sum
          icon={<MapPin size={23} className="fill-forest-600 text-white" />}
          label={<b className="text-[14.5px] text-slate-900">{profile ? `${profile.district}, ${profile.country}` : '—'}</b>}
          value={<span className="text-[12px] font-normal text-slate-700">{profile?.coords ? `${profile.coords[0].toFixed(4)}°, ${profile.coords[1].toFixed(4)}°` : 'Finding location…'}</span>}
        />
        <Sum icon={<MapIcon size={27} strokeWidth={1.5} className="text-forest-600" />} label="Total Area" value={`${totalArea.toFixed(2)} acres`} />
        <Sum icon={<Sprout size={27} strokeWidth={1.5} className="text-forest-600" />} label="Active Fields" value={String(fields.length)} />
        <Sum icon={<Leaf size={27} strokeWidth={1.5} className="text-forest-600" />} label="Crops" value={crops.length ? <>{crops.length} <span className="text-[13px] font-normal">({crops.map(cropName).join(', ')})</span></> : '—'} />
        <Sum icon={<CalendarDays size={27} strokeWidth={1.5} className="text-forest-600" />} label="Ongoing Tasks" value={String(tasks.filter((t) => !t.done).length)} />
        <Sum icon={<TriangleAlert size={27} strokeWidth={1.5} className="text-[#e8930c]" />} label="Risk Alerts" value={<span className={alerts.length ? 'text-[#e0483e]' : ''}>{alerts.length}</span>} />
      </section>

      {adding && <AddFieldForm onClose={() => setAdding(false)} onAdded={(id) => { setAdding(false); select(id); }} />}

      {/* row 1 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-[minmax(0,1.24fr)_minmax(0,1fr)_minmax(0,0.72fr)]">
        <section className={clsx(card, 'flex flex-col')}>
          <h2 className={clsx(h2, 'mb-3')}>
            <Sun size={19} className="text-forest-600" /> Farm Map
          </h2>
          {field ? (
            <>
              <FarmMap fields={fields} selected={field.id} onSelect={select} className="min-h-[300px] flex-1" />
              {fields.some((f) => f.approximate) && <p className="mt-2 text-[11.5px] text-slate-500">Field shapes are squares of the right size at each field's location. Drawing exact boundaries comes later.</p>}
            </>
          ) : (
            <Empty icon={<MapIcon size={30} />} text="Your fields will appear on the map after you add them." />
          )}
        </section>

        <section className={card}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className={h2}>
              <Waves size={19} className="text-forest-600" /> My Fields & Crops
            </h2>
            <button onClick={() => setAdding(true)} className="flex items-center gap-1 rounded-lg bg-[#11683a] px-3 py-1.5 text-[12px] font-semibold text-white">
              <Plus size={14} /> Add Field
            </button>
          </div>
          {fields.length === 0 ? (
            <div className="rounded-xl border border-dashed border-forest-300 bg-forest-50 p-5 text-center">
              <Sprout size={30} className="mx-auto text-forest-600" />
              <p className="mt-2 text-[14px] font-semibold text-slate-900">No fields yet</p>
              <p className="text-[12.5px] text-slate-700">Add each field you farm: crop, size and planting date. EVO then tracks its growth stage, health and tasks.</p>
              <button onClick={() => setAdding(true)} className="mt-3 rounded-lg bg-[#11683a] px-4 py-2 text-[13px] font-semibold text-white">
                Add your first field
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {fields.map((f) => (
                <button key={f.id} onClick={() => select(f.id)} className={clsx('rounded-xl border p-2 text-left transition', f.id === field?.id ? 'border-forest-400 ring-2 ring-forest-100' : 'border-slate-200 hover:border-forest-200')}>
                  <div className="flex gap-2.5">
                    <CropThumb crop={f.crop} className="h-[65px] w-[57px] shrink-0 rounded-lg" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-bold text-slate-900">
                        {f.code} • {cropName(f.crop)}
                      </p>
                      <p className="text-[12.5px] text-slate-700">{f.area.toFixed(2)} acres</p>
                      <span className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#eef6ec] px-2 py-0.5 text-[12px] font-semibold leading-tight text-slate-800">
                        <Leaf size={14} className="text-forest-600" />
                        <span>
                          {f.stageShort}
                          <span className="block font-normal">({f.stageAge})</span>
                        </span>
                      </span>
                    </div>
                  </div>
                  {f.health == null ? (
                    <p className="mt-1.5 text-[12.5px] text-slate-600">Health: not scanned yet</p>
                  ) : (
                    <>
                      <p className="mt-1.5 text-[12.5px] font-medium text-slate-800">Health: {f.health}%</p>
                      <span className="mt-1 block h-2 overflow-hidden rounded-full bg-slate-100">
                        <span className={clsx('block h-full rounded-full', f.health >= 85 ? 'bg-forest-600' : f.health >= 70 ? 'bg-[#9ccc3a]' : 'bg-[#f0a020]')} style={{ width: `${f.health}%` }} />
                      </span>
                    </>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-4 xl:col-span-2 xl:grid xl:grid-cols-2 xl:gap-4 xl:space-y-0 2xl:col-span-1 2xl:block 2xl:space-y-4">
          <WeatherPanel />
          <section className={card}>
            <h2 className={clsx(h2, 'mb-2')}>
              <TriangleAlert size={19} className="fill-[#e5484d] text-white" /> Disease Risk Alerts
            </h2>
            <AlertList alerts={alerts} onSelect={select} />
          </section>
        </div>
      </div>

      {/* row 2 */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.43fr)]">
        {field ? (
          <>
            <FieldDetails field={field} />
            <HealthHistory field={field} />
          </>
        ) : (
          <section className={clsx(card, 'xl:col-span-2')}>
            <Empty icon={<Leaf size={30} />} text="Field details and health history appear here after you add a field." />
          </section>
        )}
        <TaskCalendar fields={fields} />
      </div>

      {/* row 3 */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ExpensesSummary />
        <YieldSummary fields={fields} />
        <IrrigationSchedule fields={fields} />
      </div>
    </div>
  );
}

function Sum({ icon, label, value }: { icon: React.ReactNode; label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-3 xl:px-4 xl:first:pl-0">
      <span className="shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-[12.5px] text-slate-700">{label}</p>
        <p className="truncate text-[16px] font-bold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function Empty({ icon, text, children }: { icon: React.ReactNode; text: string; children?: React.ReactNode }) {
  return (
    <div className="grid min-h-[140px] place-items-center rounded-xl bg-slate-50 p-4 text-center text-[13px] text-slate-600">
      <div>
        <span className="mx-auto mb-1 block w-fit text-slate-400">{icon}</span>
        {text}
        {children}
      </div>
    </div>
  );
}

export function AlertList({ alerts, onSelect }: { alerts: ReturnType<typeof useRiskAlerts>; onSelect?: (id: string) => void }) {
  const weather = useAppStore((s) => s.weather);
  const hasFields = useAppStore((s) => s.fields.length > 0);
  if (!alerts.length)
    return (
      <p className="rounded-xl bg-forest-50 p-3 text-[12.5px] text-forest-800">
        {!hasFields ? 'Add your fields to get disease risk alerts for your crops.' : !weather ? 'Waiting for the weather forecast…' : 'No weather-related disease risk for your crops in the next 3 days.'}
      </p>
    );
  return (
    <div className="space-y-2">
      {alerts.map((a) => (
        <button key={a.id} onClick={() => a.fieldId && onSelect?.(a.fieldId)} className={clsx('flex w-full items-center gap-2.5 rounded-xl p-2.5 text-left', a.level === 'high' ? 'bg-[#fdeceb]' : 'bg-[#fff6e3]')}>
          {a.level === 'high' ? <Leaf size={20} className="shrink-0 text-[#e0483e]" /> : <Bug size={20} className="shrink-0 text-[#e8930c]" />}
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-x-1.5 text-[12.5px] font-semibold text-slate-900">
              <span className={a.level === 'high' ? 'text-[#c0362c]' : 'text-[#a8650a]'}>{a.title}</span>
              <span className="font-normal text-slate-700">({cropName(a.crop)})</span>
              <span className={clsx('ml-auto rounded px-1.5 text-[11px] font-semibold', a.level === 'high' ? 'bg-[#e5484d] text-white' : 'bg-[#f5c451] text-slate-900')}>{a.level === 'high' ? 'High' : 'Medium'}</span>
            </p>
            <p className="text-[12px] leading-snug text-slate-700">{a.message.replace(' — ', ' ')}</p>
          </div>
          <ChevronRight size={15} className="shrink-0 text-slate-600" />
        </button>
      ))}
      <p className="text-[11px] text-slate-500">From the weather forecast for your area and the crops in your fields.</p>
    </div>
  );
}

function WeatherPanel() {
  const w = useAppStore((s) => s.weather);
  return (
    <section className={card}>
      <h2 className={h2}>
        <CloudSun size={19} className="text-forest-600" /> <span>Weather<span className="block text-[12.5px] font-medium text-slate-600">{w ? w.location : 'Your area'}</span></span>
      </h2>
      {!w ? (
        <p className="mt-3 text-[12.5px] text-slate-600">{navigator.onLine ? 'Getting the forecast for your area…' : 'Connect to the internet to get the weather for your area.'}</p>
      ) : (
        <>
          <div className="mt-2 flex items-center gap-3">
            <img src={IMG.weather} alt="" className="h-12 w-16 object-contain mix-blend-multiply" />
            <div>
              <p className="text-[25px] font-bold leading-none text-slate-900">{w.tempC}°C</p>
              <p className="text-[12px] text-slate-700">{w.condition}</p>
            </div>
            <p className="ml-auto text-[12px] text-slate-800">
              H: {w.daily[0]?.high}°C&nbsp;&nbsp; L: {w.daily[0]?.low}°C
            </p>
          </div>
          <div className="mt-3 grid grid-cols-3 text-center text-[12px]">
            <p>
              <Droplets size={15} className="mx-auto text-sky-600" />
              <b className="block text-slate-900">{w.humidity}%</b>
              <span className="text-[11.5px] text-slate-600">Humidity</span>
            </p>
            <p>
              <Wind size={15} className="mx-auto text-slate-600" />
              <b className="block text-slate-900">{w.windKmh} km/h</b>
              <span className="text-[11.5px] text-slate-600">Wind</span>
            </p>
            <p>
              <CloudRain size={15} className="mx-auto text-sky-600" />
              <b className="block text-slate-900">{w.daily[0]?.rain ?? 0}%</b>
              <span className="text-[11.5px] text-slate-600">Rain (today)</span>
            </p>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">Open-Meteo · updated {formatDate(w.fetchedAt)} {new Date(w.fetchedAt).toTimeString().slice(0, 5)}</p>
        </>
      )}
    </section>
  );
}

function AddFieldForm({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const fields = useAppStore((s) => s.fields);
  const profile = useAppStore((s) => s.profile);
  const addField = useAppStore((s) => s.addField);
  const toast = useToast((s) => s.show);
  const [crop, setCrop] = useState<CropId>(profile?.crops[0] ?? 'paddy');
  const [variety, setVariety] = useState('');
  const [area, setArea] = useState('');
  const [plantedOn, setPlantedOn] = useState(today());
  const [soil, setSoil] = useState(SOILS[0]);
  const [irrigation, setIrrigation] = useState(WATERING[0]);
  const [here, setHere] = useState<[number, number] | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');

  const locate = () => {
    if (!window.isSecureContext)
      return setError('Location only works on a secure (https) address. Open EVO with https:// or on this computer with http://localhost, then try again.');
    if (!navigator.geolocation) return setError('This device cannot share its location.');
    setLocating(true);
    setError('');
    const ok = (p: GeolocationPosition) => {
      setHere([p.coords.latitude, p.coords.longitude]);
      setLocating(false);
    };
    const fail = (err: GeolocationPositionError) => {
      setLocating(false);
      setError(
        err.code === err.PERMISSION_DENIED
          ? 'Location is blocked. Click the icon left of the web address → Location → Allow, then try again. (On a computer, also turn on Windows Settings → Privacy & security → Location.)'
          : 'Could not find your location. Turn on location (GPS) and try again outdoors, or skip it – the field will be placed near your district.',
      );
    };
    // phones: GPS first; computers have no GPS, so fall back to Wi-Fi / network location
    navigator.geolocation.getCurrentPosition(ok, (err) => {
      if (err.code === err.PERMISSION_DENIED) return fail(err);
      navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: false, timeout: 20_000, maximumAge: 300_000 });
    }, { enableHighAccuracy: true, timeout: 10_000 });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const acres = Number(area);
    if (!(acres > 0 && acres <= 1000)) return setError('Enter the field size in acres (for example 1.5).');
    if (!plantedOn) return setError('Enter the planting date.');
    const id = uid();
    const code = nextCode(fields);
    addField({ id, code, crop, variety: variety.trim(), area: acres, plantedOn, soil: soil === 'Not sure' ? '' : soil, irrigation, ...(here ? { lat: here[0], lng: here[1] } : {}) });
    toast(`Field ${code} (${cropName(crop)}) added`);
    onAdded(id);
  };

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Add field">
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-[480px] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-[#123d23]">Add a field</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-600 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 text-[13px]">
          <label className="col-span-2 sm:col-span-1">
            <span className="mb-1 block font-semibold text-slate-900">Crop</span>
            <select value={crop} onChange={(e) => setCrop(e.target.value as CropId)} className={input}>
              {(Object.keys(CROPS) as CropId[]).map((c) => (
                <option key={c} value={c}>{CROPS[c].name}</option>
              ))}
            </select>
          </label>
          <label className="col-span-2 sm:col-span-1">
            <span className="mb-1 block font-semibold text-slate-900">Variety <span className="font-normal text-slate-500">(optional)</span></span>
            <input value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="e.g. Bg 358" className={input} />
          </label>
          <label>
            <span className="mb-1 block font-semibold text-slate-900">Size (acres)</span>
            <input value={area} onChange={(e) => setArea(e.target.value)} inputMode="decimal" placeholder="e.g. 1.5" className={input} />
          </label>
          <label>
            <span className="mb-1 block font-semibold text-slate-900">Planting date</span>
            <input type="date" value={plantedOn} onChange={(e) => setPlantedOn(e.target.value)} className={input} />
          </label>
          <label>
            <span className="mb-1 block font-semibold text-slate-900">Soil</span>
            <select value={soil} onChange={(e) => setSoil(e.target.value)} className={input}>
              {SOILS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>
            <span className="mb-1 block font-semibold text-slate-900">Watering</span>
            <select value={irrigation} onChange={(e) => setIrrigation(e.target.value)} className={input}>
              {WATERING.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <div className="col-span-2">
            <span className="mb-1 block font-semibold text-slate-900">Location</span>
            <button type="button" onClick={locate} className="flex h-10 items-center gap-2 rounded-lg border border-slate-300 px-3 text-[13px] font-medium text-slate-800 hover:bg-slate-50">
              <LocateFixed size={16} className="text-forest-600" /> {locating ? 'Finding…' : here ? `Here: ${here[0].toFixed(5)}, ${here[1].toFixed(5)}` : "I'm standing in this field – use my location"}
            </button>
            <p className="mt-1 text-[11.5px] text-slate-500">Optional. Without it, the field is shown near {profile?.district || 'your district'}.</p>
          </div>
        </div>
        {error && <p className="mt-3 text-[12.5px] text-red-600">{error}</p>}
        <button className="mt-4 h-11 w-full rounded-xl bg-[#11683a] text-[14px] font-semibold text-white hover:bg-[#0d5a31]">Add field</button>
      </form>
    </div>
  );
}

function FieldDetails({ field: f }: { field: Field }) {
  const removeField = useAppStore((s) => s.removeField);
  const toast = useToast((s) => s.show);
  const rows: [React.ReactNode, string, string][] = [
    [<Sprout size={17} />, 'Soil Type', f.soil],
    [<Droplet size={17} />, 'Irrigation', f.irrigation],
    [<MapPin size={17} />, 'Location', f.approximate ? 'Near your district (approximate)' : `${f.polygon[0][0].toFixed(4)}°, ${f.polygon[0][1].toFixed(4)}°`],
  ];
  return (
    <section className={card}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className={h2}>
          <Leaf size={19} className="text-forest-600" /> Field Details – {f.code} ({cropName(f.crop)})
        </h2>
        <button
          onClick={() => {
            if (!window.confirm(`Remove field ${f.code} (${cropName(f.crop)})? Its scans and tasks are kept.`)) return;
            removeField(f.id);
            toast(`Field ${f.code} removed`);
          }}
          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
          aria-label={`Remove field ${f.code}`}
        >
          <Trash2 size={16} />
        </button>
      </div>
      <div className="flex gap-3">
        {f.crop === 'paddy' ? <img src={IMG.fieldPaddy} alt="" className="h-[58px] w-[62px] shrink-0 rounded-lg object-cover" /> : <CropThumb crop={f.crop} className="h-[58px] w-[62px] shrink-0 rounded-lg" />}
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-2 text-[12.5px] sm:grid-cols-4">
          {[
            ['Field ID', f.code],
            ['Area', `${f.area.toFixed(2)} acres`],
            ['Crop', f.variety !== '—' ? `${cropName(f.crop)} (${f.variety})` : cropName(f.crop)],
            ['Planting Date', f.plantedOn],
          ].map(([k, v]) => (
            <div key={k} className="min-w-0">
              <p className="text-[11px] text-slate-600">{k}</p>
              <p className="font-medium text-slate-900">{v}</p>
            </div>
          ))}
          <p className="col-span-2 flex items-center gap-2 text-[12.5px] text-slate-700 sm:col-span-4">
            Growth Stage
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#eef6ec] px-2 py-0.5 font-medium text-slate-900">
              <Leaf size={13} className="text-forest-600" /> {f.stage} ({f.stageAge})
            </span>
          </p>
        </div>
      </div>
      <dl className="mt-3 divide-y divide-slate-100 text-[12.5px]">
        {rows.map(([icon, k, v]) => (
          <div key={k} className="grid grid-cols-[24px_100px_1fr] items-center gap-2 py-2">
            <span className="text-forest-600">{icon}</span>
            <dt className="font-medium text-slate-900">{k}</dt>
            <dd className="text-slate-800">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function HealthHistory({ field: f }: { field: Field }) {
  const [range, setRange] = useState(30);
  const data = f.history.filter((p) => -dayDiff(p.date) <= range).map((p) => ({ date: formatDate(p.date), health: p.health }));
  return (
    <section className={card}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className={h2}>
          <Leaf size={19} className="text-forest-600" /> Health History – {f.code} ({cropName(f.crop)})
        </h2>
        <select value={range} onChange={(e) => setRange(+e.target.value)} className="rounded-lg border border-slate-200 px-2 py-1 text-[12.5px] text-slate-700">
          <option value={30}>Last 30 Days</option>
          <option value={60}>Last 60 Days</option>
          <option value={100}>Last 3 Months</option>
        </select>
      </div>
      {data.length === 0 ? (
        <Empty icon={<Camera size={28} />} text={`No scans of ${cropName(f.crop).toLowerCase()} in this period. Each Crop Analysis scan of this crop adds a point here.`}>
          <Link to="/scan" className="mt-2 block font-semibold text-forest-700 underline">Scan a leaf</Link>
        </Empty>
      ) : (
        <div className="h-[159px]">
          <ResponsiveContainer>
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
              <defs>
                <linearGradient id={`hh-${f.id}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#2f9e44" stopOpacity={0.3} />
                  <stop offset="1" stopColor="#2f9e44" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#eef2ee" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#334155' }} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11, fill: '#334155' }} tickLine={false} axisLine={false} label={{ value: 'Health (%)', angle: -90, position: 'insideLeft', offset: 22, fontSize: 11, fill: '#334155' }} />
              <Tooltip formatter={(v: number) => [`${v}%`, 'Health']} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
              <Area type="linear" dataKey="health" stroke="#2f9e44" strokeWidth={2.2} fill={`url(#hh-${f.id})`} dot={{ r: 3.5, fill: '#2f9e44' }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

function TaskCalendar({ fields }: { fields: Field[] }) {
  const tasks = useAppStore((s) => s.tasks);
  const toggle = useAppStore((s) => s.toggleTask);
  const addTask = useAppStore((s) => s.addTask);
  const toast = useToast((s) => s.show);
  const [monthOffset, setMonthOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState(today());
  const [fieldId, setFieldId] = useState('');

  const now = new Date();
  const month = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const weeks = useMemo(() => {
    const start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7) - 14 + monthOffset * 28);
    return Array.from({ length: 3 }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const x = new Date(start);
        x.setDate(start.getDate() + w * 7 + d);
        return x;
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthOffset]);

  const byDay = (d: Date) => tasks.filter((t) => dayDiff(t.due, d) === 0);
  const groups = useMemo(() => {
    const open = [...tasks].filter((t) => dayDiff(t.due) >= 0).sort((a, b) => +new Date(a.due) - +new Date(b.due));
    const m = new Map<string, typeof open>();
    open.forEach((t) => {
      const k = t.due.slice(0, 10);
      m.set(k, [...(m.get(k) ?? []), t]);
    });
    return [...m.entries()].slice(0, 3);
  }, [tasks]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const d = new Date(`${due}T07:00:00`);
    addTask({ title: title.trim(), due: d.toISOString(), priority: 'medium', kind: 'other', fieldId: fieldId || undefined });
    setTitle('');
    setAdding(false);
    toast(`Task added for ${formatDate(d.toISOString())}`);
  };

  return (
    <section id="tasks" className={clsx(card, 'scroll-mt-20')}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className={h2}>
          <CalendarDays size={19} className="text-forest-600" /> Task Calendar
        </h2>
        <button onClick={() => setAdding((a) => !a)} className="flex items-center gap-1 rounded-lg border border-forest-200 px-2 py-1 text-[12px] font-medium text-forest-700 hover:bg-forest-50">
          <Plus size={13} /> Add
        </button>
      </div>
      {adding && (
        <form onSubmit={submit} className="mb-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2 sm:grid-cols-[1fr_130px_110px_auto]">
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New task, e.g. Apply urea" className={clsx(input, 'col-span-2 sm:col-span-1')} />
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={input} />
          <select value={fieldId} onChange={(e) => setFieldId(e.target.value)} className={input} aria-label="Field">
            <option value="">No field</option>
            {fields.map((f) => <option key={f.id} value={f.id}>{f.code} {cropName(f.crop)}</option>)}
          </select>
          <button className="col-span-2 h-10 rounded-lg bg-forest-600 px-3 text-[12.5px] font-semibold text-white sm:col-span-1">Save</button>
        </form>
      )}
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div>
          <div className="mb-1 flex items-center justify-between text-[13px] font-semibold text-slate-900">
            <button onClick={() => setMonthOffset((m) => m - 1)} aria-label="Previous">
              <ChevronLeft size={15} />
            </button>
            {month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
            <button onClick={() => setMonthOffset((m) => m + 1)} aria-label="Next">
              <ChevronRight size={15} />
            </button>
          </div>
          <div className="grid grid-cols-7 text-center text-[11px] text-slate-600">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <span key={d} className="py-1">{d}</span>
            ))}
          </div>
          {weeks.map((w, i) => (
            <div key={i} className="grid grid-cols-7 text-center text-[12px]">
              {w.map((d) => {
                const isToday = dayDiff(d.toISOString()) === 0;
                const n = byDay(d).filter((t) => !t.done).length;
                return (
                  <span key={d.toISOString()} className="relative grid h-9 place-items-center">
                    <span className={clsx('grid h-8 w-8 place-items-center rounded-lg', isToday ? 'bg-forest-600 font-bold text-white' : 'text-slate-900')}>{d.getDate()}</span>
                    {n > 0 && !isToday && (
                      <span className="absolute bottom-0 flex gap-0.5">
                        {Array.from({ length: Math.min(n, 2) }, (_, k) => (
                          <span key={k} className={clsx('h-1 w-1 rounded-full', k ? 'bg-amber-400' : 'bg-red-500')} />
                        ))}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          ))}
        </div>
        <div className="min-w-0">
          <p className="mb-1 text-[13px] font-semibold text-slate-900">Upcoming Tasks</p>
          {groups.length === 0 && <p className="text-[12.5px] text-slate-600">No upcoming tasks. Tap Add, or add them from a treatment plan.</p>}
          {groups.map(([day, list]) => (
            <div key={day} className="mb-2">
              <p className="text-[12.5px] font-semibold text-forest-700">{dayDiff(day) === 0 ? `Today, ${formatDate(day)}` : formatDate(day)}</p>
              <ul className="space-y-1">
                {list.map((t) => {
                  const f = fieldOf(fields, t.fieldId);
                  return (
                    <li key={t.id} className="flex items-start gap-2 text-[12.5px] text-slate-800">
                      <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} className="mt-0.5 h-4 w-4 shrink-0 accent-forest-600" aria-label={`Mark "${t.title}" done`} />
                      <span className={clsx('min-w-0', t.done && 'text-slate-400 line-through')}>
                        {t.title.split(' (')[0]} {f && `(${cropName(f.crop)} – ${f.code})`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ExpensesSummary() {
  const expenses = useAppStore((s) => s.expenses);
  const addExpense = useAppStore((s) => s.addExpense);
  const removeExpense = useAppStore((s) => s.removeExpense);
  const cur = useCurrency();
  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState<Expense['category']>('Fertilizer');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const total = expenses.reduce((a, e) => a + e.amount, 0);
  const byCat = Object.entries(
    expenses.reduce<Record<string, number>>((acc, e) => {
      acc[e.category] = (acc[e.category] ?? 0) + e.amount;
      return acc;
    }, {}),
  ).map(([name, value]) => ({ name, value }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!(n > 0)) return setError('Enter the amount spent.');
    addExpense({ id: uid(), date: today(), category, amount: Math.round(n), note: note.trim() });
    setAmount('');
    setNote('');
    setError('');
    setAdding(false);
  };

  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className={h2}>
          <Coins size={19} className="text-forest-600" /> Expenses
        </h2>
        <button onClick={() => setAdding((a) => !a)} className="flex items-center gap-1 rounded-lg border border-forest-200 px-2 py-1 text-[12px] font-medium text-forest-700 hover:bg-forest-50">
          <Plus size={13} /> Add
        </button>
      </div>
      {adding && (
        <form onSubmit={submit} className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2">
          <select value={category} onChange={(e) => setCategory(e.target.value as Expense['category'])} className={input}>
            {Object.keys(EXPENSE_COLORS).map((c) => <option key={c}>{c}</option>)}
          </select>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="numeric" placeholder={`Amount (${cur})`} className={input} />
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note, e.g. Urea 50 kg" className={clsx(input, 'col-span-2')} />
          {error && <p className="col-span-2 text-[12px] text-red-600">{error}</p>}
          <button className="col-span-2 h-9 rounded-lg bg-forest-600 text-[12.5px] font-semibold text-white">Save expense</button>
        </form>
      )}
      {expenses.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-[12.5px] text-slate-600">No expenses yet. Add what you spend on seeds, fertilizer, labour and sprays to see where your money goes.</p>
      ) : (
        <>
          <p className="mt-2 text-[20.5px] font-bold text-slate-900">
            {cur} {total.toLocaleString()}
          </p>
          <div className="mt-1 flex items-center gap-4">
            <div className="h-[110px] w-[110px] shrink-0">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byCat} dataKey="value" innerRadius={36} outerRadius={54} startAngle={90} endAngle={-270} stroke="#fff" strokeWidth={2}>
                    {byCat.map((c) => (
                      <Cell key={c.name} fill={EXPENSE_COLORS[c.name]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => `${cur} ${v.toLocaleString()}`} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="min-w-0 flex-1 space-y-1.5 text-[12px]">
              {byCat.map((c) => (
                <li key={c.name} className="grid grid-cols-[12px_1fr_auto] items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: EXPENSE_COLORS[c.name] }} />
                  <span className="text-slate-800">{c.name}</span>
                  <span className="text-slate-800">{Math.round((c.value / total) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-2 max-h-[120px] divide-y divide-slate-100 overflow-y-auto text-[12px]">
            {expenses.map((e) => (
              <li key={e.id} className="flex items-center gap-2 py-1.5">
                <span className="w-[52px] shrink-0 text-slate-500">{formatDate(e.date)}</span>
                <span className="min-w-0 flex-1 truncate text-slate-800">{e.category}{e.note && ` – ${e.note}`}</span>
                <span className="font-medium text-slate-900">{e.amount.toLocaleString()}</span>
                <button onClick={() => removeExpense(e.id)} aria-label="Delete expense" className="text-slate-400 hover:text-red-600"><Trash2 size={13} /></button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function YieldSummary({ fields }: { fields: Field[] }) {
  const harvests = useAppStore((s) => s.harvests);
  const addHarvest = useAppStore((s) => s.addHarvest);
  const removeHarvest = useAppStore((s) => s.removeHarvest);
  const [adding, setAdding] = useState(false);
  const [fieldId, setFieldId] = useState('');
  const [kg, setKg] = useState('');
  const [error, setError] = useState('');

  const byCrop = Object.entries(
    harvests.reduce<Record<string, number>>((acc, h) => {
      acc[h.crop] = (acc[h.crop] ?? 0) + h.kg;
      return acc;
    }, {}),
  ) as [CropId, number][];
  const total = byCrop.reduce((a, [, v]) => a + v, 0);
  const max = Math.max(1, ...byCrop.map(([, v]) => v));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const f = fieldOf(fields, fieldId || fields[0]?.id);
    const n = Number(kg);
    if (!f) return setError('Add a field first.');
    if (!(n > 0)) return setError('Enter the harvest in kg.');
    addHarvest({ id: uid(), date: today(), crop: f.crop, fieldId: f.id, kg: Math.round(n) });
    setKg('');
    setError('');
    setAdding(false);
  };

  return (
    <section className={card}>
      <div className="flex items-center justify-between">
        <h2 className={h2}>
          <Sprout size={19} className="text-forest-600" /> Yield (Harvests)
        </h2>
        <button onClick={() => setAdding((a) => !a)} className="flex items-center gap-1 rounded-lg border border-forest-200 px-2 py-1 text-[12px] font-medium text-forest-700 hover:bg-forest-50">
          <Plus size={13} /> Add
        </button>
      </div>
      {adding && (
        <form onSubmit={submit} className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2">
          <select value={fieldId} onChange={(e) => setFieldId(e.target.value)} className={input} aria-label="Field">
            {fields.length === 0 && <option value="">No fields yet</option>}
            {fields.map((f) => <option key={f.id} value={f.id}>{f.code} {cropName(f.crop)}</option>)}
          </select>
          <input value={kg} onChange={(e) => setKg(e.target.value)} inputMode="decimal" placeholder="Harvest (kg)" className={input} />
          {error && <p className="col-span-2 text-[12px] text-red-600">{error}</p>}
          <button className="col-span-2 h-9 rounded-lg bg-forest-600 text-[12.5px] font-semibold text-white">Save harvest</button>
        </form>
      )}
      {harvests.length === 0 ? (
        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-[12.5px] text-slate-600">No harvests recorded yet. Add each harvest (kg) to track the yield of your fields.</p>
      ) : (
        <>
          <p className="mt-2 text-[12.5px] text-slate-700">Total harvested</p>
          <p className="text-[20.5px] font-bold text-slate-900">{total.toLocaleString()} kg</p>
          <ul className="mt-3 space-y-3">
            {byCrop.map(([crop, v]) => (
              <li key={crop} className="grid grid-cols-[22px_70px_1fr_70px] items-center gap-2 text-[12.5px]">
                <span>{CROPS[crop].emoji}</span>
                <span className="font-medium text-slate-900">{cropName(crop)}</span>
                <span className="h-3 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-forest-600" style={{ width: `${(v / max) * 100}%` }} />
                </span>
                <span className="text-right text-slate-800">{v.toLocaleString()} kg</span>
              </li>
            ))}
          </ul>
          <ul className="mt-2 max-h-[90px] divide-y divide-slate-100 overflow-y-auto text-[12px]">
            {harvests.map((h) => (
              <li key={h.id} className="flex items-center gap-2 py-1.5">
                <span className="w-[52px] shrink-0 text-slate-500">{formatDate(h.date)}</span>
                <span className="min-w-0 flex-1 truncate text-slate-800">{fieldOf(fields, h.fieldId)?.code ?? ''} {cropName(h.crop)}</span>
                <span className="font-medium text-slate-900">{h.kg.toLocaleString()} kg</span>
                <button onClick={() => removeHarvest(h.id)} aria-label="Delete harvest" className="text-slate-400 hover:text-red-600"><Trash2 size={13} /></button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function IrrigationSchedule({ fields }: { fields: Field[] }) {
  const tasks = useAppStore((s) => s.tasks);
  const addTask = useAppStore((s) => s.addTask);
  const weather = useAppStore((s) => s.weather);
  const toast = useToast((s) => s.show);
  const rainSoon = weather?.daily.slice(0, 2).find((d) => d.rain >= 60);

  const planWatering = (f: Field) => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(6, 0, 0, 0);
    addTask({ title: `Water ${cropName(f.crop).toLowerCase()} (${f.code})`, fieldId: f.id, due: d.toISOString(), priority: 'medium', kind: 'irrigation' });
    toast(`Watering of ${f.code} added for tomorrow 6:00`);
  };

  return (
    <section className={card}>
      <h2 className={clsx(h2, 'mb-3')}>
        <Droplet size={19} className="fill-forest-600 text-forest-600" /> Irrigation <span className="text-[13.5px] font-medium text-slate-700">– Next 7 Days</span>
      </h2>
      {rainSoon && fields.length > 0 && (
        <p className="mb-2 flex items-center gap-2 rounded-lg bg-sky-50 p-2 text-[12px] text-sky-800">
          <CloudRain size={15} /> {rainSoon.rain}% chance of rain on {formatDate(rainSoon.date)} – you may be able to skip watering.
        </p>
      )}
      {fields.length === 0 ? (
        <p className="rounded-xl bg-slate-50 p-3 text-[12.5px] text-slate-600">Add your fields to plan their watering here.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {fields.map((f) => {
            const next = tasks
              .filter((t) => t.fieldId === f.id && t.kind === 'irrigation' && !t.done && dayDiff(t.due) >= 0 && dayDiff(t.due) <= 7)
              .sort((a, b) => +new Date(a.due) - +new Date(b.due));
            return (
              <li key={f.id} className="grid grid-cols-[110px_1fr_auto] items-center gap-2 py-2.5 text-[12.5px]">
                <span className="flex items-center gap-1.5 font-medium text-slate-900">
                  <span className={clsx('rounded-md px-2 py-0.5 text-[12px] font-bold', STATUS_CHIP[f.status])}>{f.code}</span>– {cropName(f.crop)}
                </span>
                {next.length ? (
                  <span className="text-slate-800">{next.map((t) => formatDate(t.due)).join(', ')}</span>
                ) : f.irrigation.startsWith('Rain') ? (
                  <span className="text-slate-600">Rain-fed</span>
                ) : (
                  <button onClick={() => planWatering(f)} className="w-fit text-left font-semibold text-forest-700 underline">Plan watering</button>
                )}
                <span className="flex items-center gap-1.5 text-slate-700">
                  {f.irrigation.startsWith('Sprinkler') ? <Navigation size={14} className="text-sky-600" /> : <Droplet size={14} className="text-sky-600" />} {f.irrigation.split(' (')[0]}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
