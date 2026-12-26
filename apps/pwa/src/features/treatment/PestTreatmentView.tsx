import { useEffect, useState } from 'react';
import { CropThumb } from '@/components/CropThumb';
import { Link, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import {
  Atom,
  Bug,
  CalendarPlus,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Droplet,
  Eye,
  FlaskConical,
  HardHat,
  Globe,
  Home,
  Info,
  Leaf,
  ListOrdered,
  Loader2,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Stethoscope,
} from 'lucide-react';
import { SprayCalculator } from './SprayCalculator';
import { Num, PPE, Row, Step } from './parts';
import { useAppStore } from '@/store/useAppStore';
import { useToast } from '@/components/Toast';
import { aiStatus } from '@/features/assistant/brain';
import { aiPestTreatment, libraryTreatment, pestNumbers } from '@/lib/aiTreatment';
import { CROPS } from '@/data/crops';
import { useFields } from '@/lib/farm';
import type { PestDecision, PestPlan, PestScanRecord } from '@/types';

const DECISION: Record<PestDecision, { label: string; box: string; dot: string }> = {
  monitor: { label: 'Monitor only', box: 'bg-forest-100 text-forest-700', dot: 'bg-forest-600' },
  ipm: { label: 'Start IPM control', box: 'bg-[#fde9a8] text-[#a86a00]', dot: 'bg-[#e8a10c]' },
  chemical: { label: 'Spray needed', box: 'bg-red-100 text-red-600', dot: 'bg-red-500' },
};

/** Treatment guide for a pest scan: a separate analysis and IPM plan for each pest found. */
export function PestTreatmentView({ record }: { record: PestScanRecord }) {
  const navigate = useNavigate();
  const lang = useAppStore((s) => s.lang);
  const country = useAppStore((s) => s.country);
  const organicOnly = useAppStore((s) => s.organicOnly);
  const setPestPlan = useAppStore((s) => s.setPestPlan);
  const addTask = useAppStore((s) => s.addTask);
  const toast = useToast((s) => s.show);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState('');
  const [active, setActive] = useState(0);

  const treatment = record.plan;

  const makePlan = async () => {
    setLoading(true);
    setNote('');
    try {
      if ((await aiStatus()) !== 'online') throw new Error("EVO's AI can't be reached right now.");
      setPestPlan(record.id, await aiPestTreatment(record, lang, country));
    } catch (e) {
      // no AI: use EVO's built-in guide so the farmer still gets a plan
      setPestPlan(record.id, libraryTreatment(record, country));
      setNote(`${e instanceof Error ? e.message : 'The AI plan is not available.'} Showing EVO's built-in guide instead.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // make the plan once per scan, and again when the farmer's country changes
    if (record.counts.length && (!record.plan || record.plan.country !== country || !!record.plan.organic !== organicOnly)) void makePlan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record.id, country, organicOnly]);

  const crop = record.crop in CROPS ? record.crop : 'chili';
  const fields = useFields();
  const field = fields.find((f) => f.crop === record.crop);
  const date = new Date(record.date);

  const plan: PestPlan | undefined = treatment?.plans[Math.min(active, treatment.plans.length - 1)];
  const count = plan ? record.counts.find((c) => c.pestId === plan.pestId) : undefined;
  const nums = count ? pestNumbers(record, count) : null;

  const addPlanTasks = (p: PestPlan) => {
    const at = (days: number, hour: number) => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      d.setHours(hour, 0, 0, 0);
      return d.toISOString();
    };
    const where = field ? ` (${field.code})` : '';
    if (p.chemical && !organicOnly) addTask({ title: `Spray ${p.chemical.activeIngredient} for ${p.name.toLowerCase()}${where}`, fieldId: field?.id, due: at(1, 7), priority: 'high', kind: 'spray' });
    else if (organicOnly && p.organic[0]) addTask({ title: `${p.name}: ${p.organic[0].name} (organic)${where}`, fieldId: field?.id, due: at(1, 7), priority: p.decision === 'monitor' ? 'low' : 'medium', kind: 'spray' });
    else addTask({ title: `${p.name}: ${actionStep(p)}${where}`, fieldId: field?.id, due: at(1, 7), priority: p.decision === 'monitor' ? 'low' : 'medium', kind: 'other' });
    addTask({ title: `Re-check ${p.name.toLowerCase()} – scan leaves again${where}`, fieldId: field?.id, due: at(p.recheckDays, 8), priority: 'medium', kind: 'monitoring' });
    toast(`Added to tasks: ${p.name.toLowerCase()} treatment and re-check in ${p.recheckDays} days.`);
  };

  return (
    <div className="mx-auto max-w-[1420px]">
      <nav className="-mt-1 mb-3 flex items-center gap-2 text-[13px] text-slate-700" aria-label="Breadcrumb">
        <Link to="/" aria-label="Home">
          <Home size={16} />
        </Link>
        <ChevronRight size={14} /> <Link to="/pests">Pest Identification</Link>
        <ChevronRight size={14} /> <span>Treatment Guidance</span>
      </nav>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <span className="grid h-[50px] w-[50px] place-items-center rounded-2xl bg-[#1f8a3c] text-white shadow">
            <Bug size={26} strokeWidth={2.4} />
          </span>
          <div>
            <h1 className="text-[20.5px] font-bold leading-tight text-[#123d23] sm:text-[23.5px]">Pest Treatment Plan</h1>
            <p className="text-[13.5px] text-slate-700">A separate IPM plan for each pest found in your photo.</p>
          </div>
        </div>
        <button onClick={() => navigate('/pests')} className="flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-[13.5px] font-semibold text-slate-800 hover:bg-slate-50">
          <Camera size={16} /> Scan Again
        </button>
      </div>

      {/* farmer's country and farming type (from registration): the plan follows them */}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[#e7eee4] bg-white px-4 py-2.5 shadow-card text-[13.5px] text-slate-800">
        <span className="flex items-center gap-2">
          <Globe size={17} className="text-forest-600" /> Country: <b>{country}</b>
        </span>
        <span className="flex items-center gap-2">
          <Sprout size={16} className="text-forest-600" /> {organicOnly ? <b>Organic farm (no chemical sprays)</b> : <b>Normal farm (IPM)</b>}
        </span>
        <Link to="/profile" className="font-semibold text-forest-700 underline">Change</Link>
        <span className="text-[12px] text-slate-500">Treatments follow the organic and pesticide rules of your country.</span>
      </div>

      {/* scan summary */}
      <section className="mb-4 grid grid-cols-2 items-center gap-y-3 rounded-2xl border border-[#e7eee4] bg-white p-2 shadow-card sm:grid-cols-[auto_1fr_1fr_1fr_1.4fr] sm:divide-x sm:divide-slate-200">
        <CropThumb crop={crop} className="h-[57px] w-[95px] rounded-xl" />
        <Info2 k="Crop" v={record.cropName.split(' ')[0]} />
        <Info2 k="Scanned" v={date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} />
        <Info2 k="Leaves checked" v={String(record.leaves)} />
        <div className="col-span-2 px-4 sm:col-span-1">
          <p className="text-[12px] text-slate-700">Pests found</p>
          <p className="text-[15.5px] font-bold text-slate-900">{record.counts.length ? record.counts.map((c) => `${c.estimate ? '~' : ''}${c.count} ${c.label.toLowerCase()}`).join(', ') : 'None'}</p>
        </div>
      </section>

      {!record.counts.length && <p className="rounded-xl bg-forest-50 p-4 text-sm text-forest-800">No pests were found in this scan, so no treatment is needed. Keep checking your crop every week.</p>}

      {loading && (
        <p className="flex items-center gap-2 rounded-xl bg-white p-4 text-sm text-slate-700 shadow-card">
          <Loader2 size={18} className="animate-spin text-forest-600" /> EVO is making a treatment plan for each pest…
        </p>
      )}
      {note && <p className="mb-3 flex items-start gap-2 rounded-xl bg-[#fff4e8] p-3 text-[13px] text-[#9a4a0c]"><Info size={16} className="mt-0.5 shrink-0" /> {note}</p>}

      {treatment && plan && !loading && (
        <>
          {/* one tab per pest */}
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="tablist">
            {treatment.plans.map((p, i) => {
              const c = record.counts.find((x) => x.pestId === p.pestId);
              return (
                <button
                  key={p.pestId}
                  role="tab"
                  aria-selected={i === active}
                  onClick={() => setActive(i)}
                  className={clsx('flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold', i === active ? 'border-forest-600 bg-forest-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50')}
                >
                  <span className={clsx('h-2.5 w-2.5 rounded-full', DECISION[p.decision].dot)} />
                  {p.name} {c && <span className="font-normal opacity-80">({c.estimate ? '~' : ''}{c.count})</span>}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
            <div className="space-y-4">
              {/* analysis of this pest */}
              <section className="rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-[18.5px] font-bold text-slate-900">
                    <Stethoscope size={20} className="text-forest-600" /> {plan.name} – Analysis
                  </h2>
                  <span className={clsx('rounded-lg px-3 py-1 text-[14px] font-bold', DECISION[plan.decision].box)}>{DECISION[plan.decision].label}</span>
                </div>
                {count?.scientific && <p className="-mt-2 mb-2 text-[12.5px] italic text-slate-600">{count.scientific}</p>}

                {nums && (
                  <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                    <Stat k="Seen" v={`${count?.estimate ? '~' : ''}${count?.count}`} />
                    <Stat k="Per leaf" v={nums.perLeaf.toFixed(1)} />
                    <Stat k="Action level (ET)" v={nums.et ? `${nums.et} / leaf` : 'Not known'} />
                  </div>
                )}
                {nums?.ratio != null && <EtBar ratio={nums.ratio} />}

                <p className="mt-3 text-[13.5px] leading-relaxed text-slate-800">{plan.analysis}</p>
                <p className="mt-2 flex gap-2 rounded-xl bg-slate-50 p-3 text-[13px] text-slate-800">
                  <Check size={16} className="mt-0.5 shrink-0 text-forest-600" strokeWidth={3} />
                  <span>
                    <b>Decision:</b> {plan.reason}
                  </span>
                </p>
                {plan.watchFor.length > 0 && (
                  <div className="mt-3">
                    <p className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900">
                      <Eye size={15} className="text-forest-600" /> Watch for (getting worse)
                    </p>
                    <ul className="mt-1 space-y-0.5 pl-6 text-[13px] text-slate-800">
                      {plan.watchFor.map((w) => (
                        <li key={w} className="list-disc">{w}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              {/* IPM steps for this pest */}
              <section className="rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
                <h2 className="mb-3 text-[18.5px] font-bold text-slate-900">IPM Treatment for {plan.name}</h2>
                <div className="space-y-3">
                  <Step n={1} icon={<Leaf size={19} />} title="Cultural & Mechanical Control" tag="Do First" items={plan.cultural} />
                  {plan.biological.length > 0 && <Step n={2} icon={<FlaskConical size={19} />} title="Biological Control" tag="Next Step" items={plan.biological} />}
                  <OrganicCard plan={plan} standard={treatment.organicStandard} country={treatment.country} />
                  {organicOnly && plan.decision === 'chemical' ? (
                    <div className="flex items-start gap-3 rounded-xl border border-forest-200 bg-forest-50 p-4">
                      <Num n={4} big />
                      <div>
                        <h3 className="text-[16px] font-bold text-forest-800">Organic farm: no chemical spray</h3>
                        <p className="text-[13px] text-forest-800">
                          This pest is above the action level. Use the organic treatments above every 5–7 days and scan again in {plan.recheckDays} days. If it keeps spreading, ask {officer(country)} about organic-approved products.
                        </p>
                      </div>
                    </div>
                  ) : plan.chemical ? (
                    <ChemicalCard chem={plan.chemical} ppe={treatment.ppe} />
                  ) : plan.decision === 'chemical' ? (
                    <div className="flex items-start gap-3 rounded-xl border border-[#f5c99a] bg-[#fff4e8] p-4">
                      <Num n={4} orange big />
                      <div>
                        <h3 className="text-[16px] font-bold text-[#c2410c]">A spray may be needed – ask for a registered product</h3>
                        <p className="text-[13px] text-slate-800">
                          {plan.reason} EVO doesn't have a checked product for {plan.name.toLowerCase()} on {record.cropName.toLowerCase()} yet. Ask {officer(record.plan?.country ?? 'Sri Lanka')} for a product registered in {record.plan?.country ?? 'your country'}, and follow its label. Start steps 1 and 2 now.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3 rounded-xl border border-forest-200 bg-forest-50 p-4">
                      <Num n={4} big />
                      <div>
                        <h3 className="text-[16px] font-bold text-forest-800">No chemical spray needed</h3>
                        <p className="text-[13px] text-forest-800">{plan.reason} Spraying now would waste money and kill the natural enemies that help you.</p>
                      </div>
                    </div>
                  )}
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button onClick={() => addPlanTasks(plan)} className="flex h-10 items-center gap-2 rounded-xl bg-[#11683a] px-5 text-[13.5px] font-semibold text-white hover:bg-[#0d5a31]">
                    <CalendarPlus size={16} /> Add to tasks
                  </button>
                  <span className="flex items-center gap-1.5 text-[13px] text-slate-700">
                    <RefreshCw size={14} /> Scan again in {plan.recheckDays} day{plan.recheckDays === 1 ? '' : 's'} to see if it worked.
                  </span>
                </div>
              </section>
            </div>

            <div className="space-y-4">
              {/* all pests together */}
              {treatment.plans.length > 1 && (
                <section className="rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
                  <h2 className="mb-2 flex items-center gap-2 text-[16px] font-bold text-slate-900">
                    <ListOrdered size={18} className="text-forest-600" /> Treat in this order
                  </h2>
                  <ol className="space-y-1.5">
                    {treatment.priority.map((name, i) => {
                      const p = treatment.plans.find((x) => x.name.toLowerCase() === name.toLowerCase());
                      return (
                        <li key={name} className="flex items-center gap-2 text-[13.5px] text-slate-800">
                          <Num n={i + 1} /> <span className="font-semibold">{name}</span>
                          {p && <span className={clsx('ml-auto rounded-md px-2 py-0.5 text-[11.5px] font-semibold', DECISION[p.decision].box)}>{DECISION[p.decision].label}</span>}
                        </li>
                      );
                    })}
                  </ol>
                  {treatment.combined.length > 0 && (
                    <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-[13px] text-slate-800">
                      {treatment.combined.map((t) => (
                        <li key={t} className="flex gap-2">
                          <Sparkles size={14} className="mt-0.5 shrink-0 text-forest-600" /> {t}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )}

              {(record.beneficials?.length || record.parasitized) ? (
                <section className="rounded-2xl border border-forest-200 bg-forest-50 p-4 text-[13px] text-forest-800">
                  <p className="flex items-center gap-2 font-semibold"><ShieldCheck size={16} /> Natural enemies in your field</p>
                  <p className="mt-1">
                    {[...(record.beneficials ?? []), ...(record.parasitized ? [`${record.parasitized} parasitized pests (mummies)`] : [])].join('; ')}. Protect them – avoid broad-spectrum sprays.
                  </p>
                </section>
              ) : null}

              {/* the label scanner is left out until it really reads labels (it is a demo for now) */}
              {!organicOnly && plan.chemical && plan.chemical.dosageMlPerLitre > 0 && <SprayCalculator defaultArea={field?.area ?? 1} defaultDose={plan.chemical.dosageMlPerLitre} unit={plan.chemical.unit} />}

              {treatment.consultOfficer && (
                <p className="flex items-start gap-2 rounded-xl bg-[#fff4e8] p-3 text-[13px] text-[#9a4a0c]">
                  <Phone size={16} className="mt-0.5 shrink-0" /> Please confirm this plan with {officer(country)}.
                </p>
              )}

              <button
                onClick={() => navigate(`/assistant?q=${encodeURIComponent(`How do I control ${plan.name.toLowerCase()} on my ${record.cropName.toLowerCase()}?`)}`)}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-[13.5px] font-semibold text-slate-800 hover:bg-slate-50"
              >
                <MessageCircle size={16} /> Ask EVO about {plan.name.toLowerCase()}
              </button>
            </div>
          </div>

          {treatment.summary && <p className="mt-4 rounded-xl bg-white p-3 text-[13.5px] text-slate-800 shadow-card">{treatment.summary}</p>}
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-slate-500">
            <Info size={13} />
            {treatment.source === 'ai' ? 'Plan made by EVO AI for this scan.' : "From EVO's built-in guide."} Dosages are not yet checked against the Registrar of Pesticides list – always follow the product label.
            {treatment.source === 'library' && (
              <button onClick={makePlan} className="font-semibold text-forest-700 underline">Try EVO AI again</button>
            )}
          </p>
        </>
      )}
    </div>
  );
}

/** A doable step for the task title (a spray, trap or removal rather than "protect natural enemies"). */
function actionStep(p: PestPlan) {
  const steps = [...p.biological, ...p.cultural];
  const step = steps.find((s) => /spray|trap|release|remove|prune|hand-pick|apply/i.test(s)) ?? steps[0] ?? 'IPM control';
  const short = step.replace(/\.$/, '');
  return short.length > 70 ? `${short.slice(0, 67).replace(/\s+\S*$/, '')}…` : short;
}

/** Who to ask for advice in the farmer's country. */
function officer(country: string) {
  return country === 'Sri Lanka' ? 'your local Agriculture Instructor or call the DOA hotline 1920' : 'your local agriculture extension officer';
}

/** Organic treatments for this pest, allowed and easy to get in the farmer's country. */
function OrganicCard({ plan, standard, country }: { plan: PestPlan; standard: string; country: string }) {
  if (!plan.organic.length) return null;
  return (
    <div className="rounded-xl border border-forest-200 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Num n={3} big />
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#eef6ec] text-forest-600">
          <Sprout size={19} />
        </span>
        <h3 className="text-[16px] font-bold text-slate-900">Organic Treatment</h3>
        <span className="rounded-full bg-[#e3f3df] px-2.5 py-0.5 text-[12px] font-semibold text-forest-700">For {country}</span>
      </div>
      <p className="mt-1 text-[12.5px] text-slate-600 sm:pl-[110px]">
        {standard ? `Allowed under ${standard}.` : 'General organic options (EVO AI could not check your country’s rules).'}
      </p>
      <div className="mt-3 grid gap-2.5 sm:pl-[110px] md:grid-cols-2">
        {plan.organic.map((o) => (
          <div key={o.name} className="rounded-xl bg-[#f3f9f1] p-3 text-[12.5px] text-slate-800">
            <p className="text-[13.5px] font-bold text-forest-800">{o.name}</p>
            <p className="mt-1"><b>Make:</b> {o.recipe}</p>
            <p className="mt-0.5"><b>Use:</b> {o.howToUse}</p>
            <p className="mt-0.5 text-slate-600"><b>Get it:</b> {o.whereToGet}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Info2({ k, v }: { k: string; v: string }) {
  return (
    <div className="px-4">
      <p className="text-[12px] text-slate-700">{k}</p>
      <p className="text-[17px] font-bold text-slate-900">{v}</p>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-2 py-2">
      <p className="text-[11.5px] text-slate-600">{k}</p>
      <p className="text-[16px] font-bold text-slate-900">{v}</p>
    </div>
  );
}

/** How far the count is from the economic threshold (ET = 100 %). */
function EtBar({ ratio }: { ratio: number }) {
  const pct = Math.min(100, (ratio / 2) * 100); // the bar shows 0 to 2 × ET
  const color = ratio >= 1 ? 'bg-red-500' : ratio >= 0.5 ? 'bg-[#e8a10c]' : 'bg-forest-600';
  return (
    <div>
      <div className="relative h-3 rounded-full bg-slate-100">
        <div className={clsx('h-3 rounded-full', color)} style={{ width: `${pct}%` }} />
        <div className="absolute inset-y-[-4px] left-1/2 w-0.5 bg-slate-800" title="Action level (ET)" />
      </div>
      <div className="mt-1 flex justify-between text-[11.5px] text-slate-600">
        <span>0</span>
        <span className="font-semibold text-slate-800">ET</span>
        <span>2× ET</span>
      </div>
      <p className="mt-0.5 text-[12.5px] text-slate-700">{Math.round(ratio * 100)}% of the action level</p>
    </div>
  );
}

function ChemicalCard({ chem, ppe }: { chem: NonNullable<PestPlan['chemical']>; ppe: string }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Num n={4} orange big />
        <span className="grid h-10 w-10 place-items-center rounded-full bg-[#fff2e6] text-[#f57c1f]">
          <FlaskConical size={19} />
        </span>
        <h3 className="text-[16px] font-bold text-slate-900">Chemical Control</h3>
        <span className="rounded-full bg-[#fff2e6] px-2.5 py-0.5 text-[12px] font-semibold text-[#e8930c]">Above action level</span>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
        <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-[12.5px]">
          <Row icon={<Atom size={15} />} k="Active Ingredient" v={chem.formulation ? `${chem.activeIngredient} (${chem.formulation})` : chem.activeIngredient} />
          <Row icon={<Droplet size={15} />} k="Label Dosage" v={chem.dosageText} sub={chem.dosageMlPerLitre ? `(≈ ${Math.round(chem.dosageMlPerLitre * 400)} ${chem.unit} per acre)` : undefined} />
          <Row icon={<Clock size={15} />} k="Pre-Harvest Interval (PHI)" v={`${chem.phiDays} days`} />
          {chem.moaGroup && <Row icon={<ShieldCheck size={15} />} k="Mode-of-Action Group" v={chem.moaGroup} sub="(Rotate with a different group next time)" />}
          {chem.sprayInterval && <Row icon={<RefreshCw size={15} />} k="Spray Interval" v={chem.sprayInterval} />}
        </dl>
        <div className="rounded-xl bg-[#fff4e8] p-3">
          <p className="flex items-center gap-2 text-[13.5px] font-semibold text-[#e8730c]">
            <HardHat size={17} /> Required PPE
          </p>
          {ppe && <p className="mt-1 text-[12.5px] text-slate-800">{ppe}</p>}
          <ul className="mt-2 space-y-1.5 text-[12.5px] text-slate-800">
            {PPE.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2">
                <Icon size={16} className="shrink-0 text-slate-800" /> {label}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
