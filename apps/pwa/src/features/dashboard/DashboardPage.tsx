import { Link, useNavigate } from 'react-router-dom';
import { useState, type FormEvent } from 'react';
import { clsx } from 'clsx';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronRight,
  Clock,
  CloudRain,
  Droplet,
  Droplets,
  FlaskConical,
  Leaf,
  Map as MapIcon,
  MapPin,
  Mic,
  ShieldAlert,
  Sparkles,
  SprayCan,
  Sprout,
  Wind,
  Eye,
  Shovel,
  TriangleAlert,
  CalendarCheck,
  ScanLine,
} from 'lucide-react';
import { Ring, scanImage } from '@/components/ui';
import { scanLink, scanTitle } from '@/lib/scanInfo';
import { EvoAvatar } from '@/components/avatar/EvoAvatar';
import { FarmMap } from '@/features/farm/FarmMap';
import { useAppStore } from '@/store/useAppStore';
import { useT } from '@/i18n/useT';
import { USER } from '@/data/farm';
import { cropName, farmHealth as avgHealth, fieldOf, useFields, useRiskAlerts } from '@/lib/farm';
import { CROPS } from '@/data/crops';
import { IMG } from '@/data/assets';
import { dayDiff, formatTime, formatWhen } from '@/lib/format';
import type { Severity, Task } from '@/types';

const SEV: Record<Severity, { label: string; box: string }> = {
  none: { label: 'Healthy', box: 'bg-[#e8f5e9] text-[#2e7d32]' },
  low: { label: 'Low', box: 'bg-[#e8f5e9] text-[#2e7d32]' },
  medium: { label: 'Medium', box: 'bg-[#fff3dc] text-[#e8930c]' },
  high: { label: 'High', box: 'bg-[#fde8e6] text-[#e0483e]' },
};

const TASK_ICON: Record<Task['kind'], { icon: typeof SprayCan; cls: string }> = {
  spray: { icon: SprayCan, cls: 'text-[#f0a020]' },
  fertilizer: { icon: FlaskConical, cls: 'text-forest-600' },
  weeding: { icon: Shovel, cls: 'text-forest-600' },
  irrigation: { icon: Droplet, cls: 'text-sky-600' },
  monitoring: { icon: Eye, cls: 'text-slate-600' },
  other: { icon: CalendarCheck, cls: 'text-forest-600' },
};

export function DashboardPage() {
  const scans = useAppStore((s) => s.scans);
  const tasks = useAppStore((s) => s.tasks);
  const toggleTask = useAppStore((s) => s.toggleTask);
  const profileFirstName = useAppStore((s) => s.profile?.name.split(' ')[0]);

  const fields = useFields();
  const alerts = useRiskAlerts();
  const totalArea = fields.reduce((a, f) => a + f.area, 0);
  const farmHealth = avgHealth(fields);
  const scannedFields = fields.filter((f) => f.health != null).length;
  const recentIssues = scans.filter((s) => (s.severity === 'medium' || s.severity === 'high') && dayDiff(s.createdAt) >= -14);
  const issues = recentIssues.length;
  const newIssues = recentIssues.filter((s) => dayDiff(s.createdAt) === 0).length;
  const crops = [...new Set(fields.map((f) => f.crop))];
  const upcoming = [...tasks].filter((t) => !t.done || dayDiff(t.due) === 0).sort((a, b) => +new Date(a.due) - +new Date(b.due)).slice(0, 4);

  return (
    <div className="mx-auto max-w-[1420px]">
      {/* greeting */}
      <div className="mb-5 lg:-mt-1">
        <h1 className="text-[22px] font-bold leading-tight text-[#123d23] sm:text-[29.5px]">
          Welcome back, {profileFirstName ?? USER.firstName} <span className="inline-block">👋</span>
        </h1>
        <p className="mt-1 text-[13.5px] text-slate-600 sm:text-[16px]">Here's your farm overview and crop health status.</p>
      </div>

      {/* stat cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat tone="bg-white" iconBg="bg-[#e3f2df]" icon={<Sprout size={20} className="text-forest-600" />} label="Farm Health" value={farmHealth == null ? '—' : `${farmHealth}%`}
          sub={<span className="text-slate-600">{farmHealth == null ? 'Scan your crops to see it' : `From ${scannedFields} scanned field${scannedFields === 1 ? '' : 's'}`}</span>}
          right={<Ring value={farmHealth ?? 0} size={48} stroke={8} color="#1f7a3d" />} />
        <Stat tone="bg-[#fff8ef]" iconBg="bg-[#fde9d2]" icon={<Leaf size={20} className="text-[#e8930c]" />} label="Active Issues" value={String(issues)}
          sub={<span className={clsx('flex items-center gap-1', newIssues ? 'text-[#e0483e]' : 'text-slate-600')}>{newIssues ? `+${newIssues} new today` : 'Last 14 days'}</span>}
          right={<span className="grid h-12 w-12 place-items-center rounded-full bg-[#fde3c4]"><TriangleAlert size={23} className="text-[#e8930c]" /></span>} />
        <Stat tone="bg-[#f2faf0]" iconBg="bg-[#dcefd6]" icon={<MapIcon size={20} className="text-forest-600" />} label="Total Fields" value={String(fields.length)}
          sub={<span className="text-slate-600">{totalArea.toFixed(1)} acres</span>}
          right={<MapIcon size={34} strokeWidth={1.3} className="text-forest-500" />} />
        <Stat tone="bg-[#fffaf0]" iconBg="bg-[#fdeccf]" icon={<Sprout size={20} className="text-[#e8930c]" />} label="Active Crops" value={String(crops.length)}
          sub={<span className="block truncate text-slate-600">{crops.length ? crops.map(cropName).join(', ') : 'Add fields in My Farm'}</span>}
          right={<Leaf size={31} strokeWidth={1.3} className="text-[#d9b24a]" />} />
      </div>

      {/* row 2 */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.33fr)_minmax(0,1fr)_minmax(0,1.07fr)]">
        <Panel icon={<Camera size={19} />} title="Recent Crop Scans" to="/scan">
          {scans.length === 0 && (
            <p className="rounded-xl bg-slate-50 p-4 text-[13px] text-slate-600">
              No scans yet. <Link to="/scan" className="font-semibold text-forest-700 underline">Scan a leaf</Link> to check your crop's health.
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {scans.slice(0, 3).map((s) => {
              return (
                <li key={s.id}>
                  <Link to={scanLink(s)} className="flex items-center gap-3 py-2.5">
                    <img src={scanImage(s)} alt="" className="h-[52px] w-[65px] shrink-0 rounded-xl object-cover sm:h-[64px] sm:w-[96px]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-slate-700">{CROPS[s.crop].name}</p>
                      <p className="truncate text-[14.5px] font-semibold text-slate-900">{scanTitle(s)}</p>
                      <p className="mt-0.5 flex items-center gap-1 text-[12px] text-slate-500">
                        <Clock size={13} /> {formatWhen(s.createdAt).replace(/, /, ', ')}
                      </p>
                    </div>
                    <div className="hidden w-[74px] shrink-0 rounded-xl bg-[#eef6ec] py-2 text-center sm:block">
                      <p className="text-[16px] font-bold text-slate-800">{s.confidence ? `${Math.round(s.confidence * 100)}%` : '—'}</p>
                      <p className="text-[11px] text-slate-500">Confidence</p>
                    </div>
                    <div className={clsx('w-[74px] shrink-0 rounded-xl py-2 text-center', SEV[s.severity].box)}>
                      <p className="text-[15.5px] font-bold">{SEV[s.severity].label}</p>
                      <p className="text-[11px] opacity-80">Severity</p>
                    </div>
                    <ChevronRight size={17} className="shrink-0 text-slate-500" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel icon={<CalendarDays size={19} />} title="Upcoming Tasks" to="/farm#tasks">
          {upcoming.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-[13px] text-slate-600">No tasks yet. Add them in My Farm, from a treatment plan, or ask EVO ("remind me to spray tomorrow at 7").</p>}
          <ul className="space-y-2">
            {upcoming.map((t, i) => {
              const ic = TASK_ICON[t.kind];
              const [main, extra] = t.title.split(/ (?=\()/);
              return (
                <li key={t.id} className={clsx('flex items-center gap-3 rounded-xl px-3 py-2.5', i === 0 && !t.done ? 'border border-[#f6dcb6] bg-[#fff7ec]' : 'border border-transparent')}>
                  <input type="checkbox" checked={t.done} onChange={() => toggleTask(t.id)} className="h-[18px] w-[18px] shrink-0 cursor-pointer rounded border-slate-400 accent-forest-600" aria-label={`Mark "${t.title}" done`} />
                  <div className="min-w-0 flex-1">
                    <p className={clsx('truncate text-[13.5px]', t.done ? 'text-slate-400 line-through' : 'text-slate-900')}>
                      <b className="font-semibold">{main}</b> {extra ?? (fieldOf(fields, t.fieldId) ? `(${fieldOf(fields, t.fieldId)!.code})` : '')}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] text-slate-600">
                      <CalendarDays size={13} /> {formatWhen(t.due)}
                    </p>
                  </div>
                  <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-full', i === 0 ? 'bg-[#fde9c8]' : 'bg-[#eef6ec]')}>
                    <ic.icon size={17} className={ic.cls} />
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>

        <div className="space-y-4">
          <WeatherCard />
          <section className="rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
            <h2 className="flex items-center gap-2 text-[16px] font-bold text-[#123d23]">
              <ShieldAlert size={19} className="fill-[#f5a524] text-[#f5a524] [&>path]:stroke-white" /> Disease Risk Alert
            </h2>
            <div className="mt-3 space-y-2">
              {alerts.length === 0 && (
                <p className="rounded-xl bg-forest-50 p-3 text-[12.5px] text-forest-800">
                  {fields.length ? 'No weather-related disease risk for your crops in the next 3 days.' : 'Add your fields in My Farm to get disease risk alerts.'}
                </p>
              )}
              {alerts.map((a) => (
                <Link key={a.id} to={`/farm?field=${a.fieldId}`} className={clsx('flex items-center gap-3 rounded-xl px-3 py-2.5', a.level === 'high' ? 'bg-[#fdeceb]' : 'bg-[#fff6e8]')}>
                  <Leaf size={19} className={clsx('shrink-0', a.level === 'high' ? 'fill-[#e0483e] text-[#e0483e]' : 'fill-[#f0a020] text-[#f0a020]')} />
                  <div className="min-w-0 flex-1">
                    <p className={clsx('text-[13.5px] font-semibold', a.level === 'high' ? 'text-[#d93a30]' : 'text-[#d9820a]')}>
                      {a.title} – {cropName(a.crop)}
                    </p>
                    <p className="truncate text-[12.5px] text-slate-700">{a.message.split(' — ')[0]}</p>
                  </div>
                  <ChevronRight size={15} className="shrink-0 text-slate-500" />
                </Link>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* row 3 */}
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.54fr)_minmax(0,1fr)]">
        <section className="rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 text-[17px] font-bold text-[#123d23]">
              <MapIcon size={19} className="fill-forest-600 text-forest-700" /> My Farm – Field Health Map
            </h2>
            <Link to="/farm" className="flex items-center gap-1 text-[13px] font-medium text-slate-700 hover:text-forest-700">
              View Farm <ArrowRight size={15} />
            </Link>
          </div>
          {fields.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-5 text-center text-[13px] text-slate-600">
              No fields yet. <Link to="/farm" className="font-semibold text-forest-700 underline">Add your fields</Link> to see them on the map with their health.
            </p>
          ) : (
          <div className="grid gap-4 md:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
            <FarmMap fields={fields} variant="mini" className="h-[172px]" />
            <div className="rounded-xl border border-slate-100 p-3">
              <p className="mb-2 text-[13.5px] font-semibold text-slate-800">Field Health Status</p>
              <ul className="space-y-2.5">
                {fields.map((f) => {
                  const ok = f.health == null || f.health >= 85;
                  return (
                    <li key={f.id} className="flex items-center gap-2 text-[12.5px]">
                      {ok ? <CheckCircle2 size={15} className="shrink-0 fill-forest-600 text-white" /> : <AlertTriangle size={15} className="shrink-0 fill-[#f0a020] text-white" />}
                      <span className="w-[79px] shrink-0 truncate font-medium text-slate-800">
                        {f.code} – {cropName(f.crop)}
                      </span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                        <span className={clsx('block h-full rounded-full', ok ? 'bg-forest-600' : 'bg-[#f0a020]')} style={{ width: `${f.health ?? 0}%` }} />
                      </span>
                      <span className="w-14 text-right font-medium text-slate-700">{f.health == null ? 'No scan' : `${f.health}%`}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
          )}
        </section>

        <AskEvoCard />
      </div>
    </div>
  );
}

function Stat({ tone, iconBg, icon, label, value, sub, right }: { tone: string; iconBg: string; icon: React.ReactNode; label: string; value: string; sub: React.ReactNode; right: React.ReactNode }) {
  return (
    <div className={clsx('flex items-center gap-3 rounded-2xl border border-[#e7eee4] p-4 shadow-card sm:gap-4 sm:px-5', tone)}>
      <span className={clsx('hidden h-12 w-12 shrink-0 place-items-center rounded-2xl sm:grid', iconBg)}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium text-slate-800 sm:text-[15.5px]">{label}</p>
        <p className="text-[20.5px] font-bold leading-tight text-[#123d23] sm:text-[25px]">{value}</p>
        <div className="text-[12px] sm:text-[13px]">{sub}</div>
      </div>
      <div className="hidden shrink-0 md:block">{right}</div>
    </div>
  );
}

function Panel({ icon, title, to, children }: { icon: React.ReactNode; title: string; to: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 text-[17px] font-bold text-[#123d23]">
          <span className="text-forest-700">{icon}</span> {title}
        </h2>
        <Link to={to} className="flex items-center gap-1 text-[13px] font-medium text-slate-700 hover:text-forest-700">
          View All <ArrowRight size={15} />
        </Link>
      </div>
      {children}
    </section>
  );
}

export function WeatherCard() {
  const w = useAppStore((s) => s.weather);
  if (!w)
    return (
      <section className="rounded-2xl border border-[#dfeaf3] bg-gradient-to-br from-[#eef6fd] to-[#f7fbff] p-4 shadow-card">
        <h2 className="flex items-center gap-1.5 text-[16px] font-bold text-[#123d23]">
          <MapPin size={17} className="fill-forest-600 text-white" /> Weather
        </h2>
        <p className="mt-2 text-[13px] text-slate-700">{navigator.onLine ? 'Getting the forecast for your area…' : 'Connect to the internet to get the weather for your area.'}</p>
      </section>
    );
  return (
    <section className="rounded-2xl border border-[#dfeaf3] bg-gradient-to-br from-[#eef6fd] to-[#f7fbff] p-4 shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-1.5 text-[16px] font-bold text-[#123d23]">
          <MapPin size={17} className="fill-forest-600 text-white" /> Weather <span className="font-medium text-forest-700">– {w.location}</span>
        </h2>
        <span className="hidden text-[12px] text-slate-600 2xl:inline">Updated {formatTime(w.fetchedAt)}</span>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <img src={IMG.weather} alt="" className="h-[58px] w-[65px] object-contain mix-blend-multiply" />
        <div>
          <p className="text-[29.5px] font-bold leading-none text-slate-900">{w.tempC}°C</p>
          <p className="mt-1 text-[13px] text-slate-700">{w.condition}</p>
        </div>
        <dl className="ml-auto space-y-1.5 border-l border-slate-200 pl-4 text-[12.5px]">
          <div className="flex items-center gap-2">
            <Droplets size={14} className="text-slate-600" /> <dt className="w-16 text-slate-700">Humidity</dt> <dd className="whitespace-nowrap font-semibold text-slate-900">{w.humidity}%</dd>
          </div>
          <div className="flex items-center gap-2">
            <Wind size={14} className="text-slate-600" /> <dt className="w-16 text-slate-700">Wind</dt> <dd className="whitespace-nowrap font-semibold text-slate-900">{w.windKmh} km/h</dd>
          </div>
          <div className="flex items-center gap-2">
            <CloudRain size={14} className="text-slate-600" /> <dt className="w-16 text-slate-700">Rain today</dt> <dd className="whitespace-nowrap font-semibold text-slate-900">{w.daily[0]?.rain ?? 0}%</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

export function AskEvoCard({ className }: { className?: string }) {
  const t = useT();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/assistant?q=${encodeURIComponent(q.trim())}` : '/assistant');
  };
  return (
    <section className={clsx('relative flex min-h-[250px] overflow-hidden rounded-2xl bg-gradient-to-br from-[#11683a] via-[#0d5a31] to-[#0a4526] text-white shadow-card', className)}>
      <svg className="pointer-events-none absolute -right-6 -top-4 h-28 w-28 opacity-30" viewBox="0 0 100 100" aria-hidden>
        <path d="M10 90 C 10 40, 50 10, 95 8 C 92 60, 60 92, 10 90 Z" fill="#7cd36b" />
      </svg>
      <div className="relative hidden w-[42%] shrink-0 sm:block">
        <EvoAvatar size={168} className="absolute bottom-2 left-1/2 -translate-x-1/2" />
      </div>
      <div className="relative flex flex-1 flex-col justify-center p-5 sm:pl-0">
        <h2 className="flex items-center gap-2 text-[23.5px] font-bold">
          <Sparkles size={19} className="text-[#f5d33b]" /> {t('evo.ask')}
        </h2>
        <p className="mt-1 text-[14.5px] leading-snug text-white/90">{t('evo.askSub')}</p>
        <form onSubmit={submit} className="mt-5 flex items-center gap-2">
          <button type="button" onClick={() => navigate('/assistant?voice=1')} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#36a84a] shadow-glow hover:bg-[#3dbb53]" aria-label={t('evo.talk')}>
            <Mic size={19} />
          </button>
          <div className="relative flex-1">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ask a question…"
              className="h-10 w-full rounded-full bg-white pl-5 pr-12 text-[13.5px] text-slate-800 outline-none placeholder:text-slate-500"
            />
            <Link to="/scan" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-slate-700 hover:bg-slate-100" aria-label="Scan a crop">
              <Camera size={17} />
            </Link>
          </div>
        </form>
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-white/70">
          <ScanLine size={13} /> Try: "What tasks do I have today?"
        </p>
      </div>
    </section>
  );
}
