import { useEffect, useMemo } from 'react';
import { CropThumb } from '@/components/CropThumb';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { clsx } from 'clsx';
import {
  ArrowRight,
  Bug,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Droplet,
  FlaskConical,
  HardHat,
  Home,
  Image as ImageIcon,
  Info,
  Leaf,
  MapPin,
  Plus,
  ShieldCheck,
  Sprout,
  Target,
  TriangleAlert,
  Atom,
} from 'lucide-react';
import { Ring } from '@/components/ui';
import { SprayCalculator } from './SprayCalculator';
import { LabelScanner } from './LabelScanner';
import { Num, PPE, Row, Step } from './parts';
import { PestTreatmentView } from './PestTreatmentView';
import { useAppStore } from '@/store/useAppStore';
import { DISEASES, DISEASE_BY_ID } from '@/data/diseases';
import { PEST_BY_ID } from '@/data/pests';
import { CROPS } from '@/data/crops';
import { fieldOf, useFields } from '@/lib/farm';
import { IMG } from '@/data/assets';
import type { ChemicalControl, CropId, Severity } from '@/types';

interface Plan {
  title: string;
  scientific: string;
  crop: CropId;
  cultural: string[];
  biological: string[];
  chemical?: ChemicalControl;
  isPest: boolean;
}

const SEV_BOX: Record<Severity, string> = {
  none: 'bg-forest-100 text-forest-700',
  low: 'bg-forest-100 text-forest-700',
  medium: 'bg-[#fde9a8] text-[#a86a00]',
  high: 'bg-red-100 text-red-600',
};

export function TreatmentPage() {
  const [params] = useSearchParams();
  const pestScan = useAppStore((s) => s.pestScans.find((p) => p.id === params.get('pestScan')));
  // pests found by Pest Identification get their own per-pest plan
  if (pestScan) return <PestTreatmentView record={pestScan} />;
  return <ProblemTreatment />;
}

function ProblemTreatment() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const scans = useAppStore((s) => s.scans);
  const fields = useFields();

  const pestId = params.get('pest');
  const diseaseId = params.get('disease') ?? (pestId ? null : 'tomato-early-blight');
  const scan = scans.find((s) => s.id === params.get('scan')) ?? scans.find((s) => s.diseaseId === diseaseId);

  const plan: Plan | null = useMemo(() => {
    if (pestId && PEST_BY_ID[pestId]) {
      const p = PEST_BY_ID[pestId];
      return {
        title: p.name,
        scientific: p.scientific,
        crop: p.crops[0],
        cultural: p.ipm,
        biological: [`Protect natural enemies: ${p.enemies.map((e) => e.name.toLowerCase()).join(', ')}.`, 'Avoid broad-spectrum insecticides that kill beneficial insects.', 'Neem-based sprays (azadirachtin) as a first option.'],
        chemical: p.chemical,
        isPest: true,
      };
    }
    const d = diseaseId ? DISEASE_BY_ID[diseaseId] : undefined;
    return d ? { title: d.name, scientific: d.scientific, crop: d.crop, cultural: d.cultural, biological: d.biological, chemical: d.chemical, isPest: false } : null;
  }, [pestId, diseaseId]);

  useEffect(() => {
    if (hash === '#spray') window.setTimeout(() => document.getElementById('spray')?.scrollIntoView({ behavior: 'smooth' }), 150);
  }, [hash]);

  if (!plan) return <p className="text-slate-600">No treatment found.</p>;

  const field = fieldOf(fields, scan?.fieldId) ?? fields.find((f) => f.crop === plan.crop);
  const healthy = !plan.isPest && DISEASE_BY_ID[diseaseId!]?.kind === 'healthy';
  const chem = plan.chemical;
  const waterPerAcre = 400;

  return (
    <div className="mx-auto max-w-[1420px]">
      {/* breadcrumb + header */}
      <nav className="-mt-1 mb-3 flex items-center gap-2 text-[13px] text-slate-700" aria-label="Breadcrumb">
        <Link to="/" aria-label="Home">
          <Home size={16} />
        </Link>
        <ChevronRight size={14} /> <span>Treatment Guidance</span>
      </nav>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <span className="grid h-[50px] w-[50px] place-items-center rounded-2xl bg-[#1f8a3c] text-white shadow">
            <Plus size={27} strokeWidth={3.2} />
          </span>
          <div>
            <h1 className="text-[20.5px] font-bold leading-tight text-[#123d23] sm:text-[23.5px]">Pesticide & Treatment Guidance</h1>
            <p className="text-[13.5px] text-slate-700">Get safe, effective, and registered treatment recommendations (IPM-first).</p>
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={() => navigate('/scan')} className="flex h-10 items-center gap-2 rounded-xl bg-[#11683a] px-5 text-[13.5px] font-semibold text-white shadow hover:bg-[#0d5a31]">
            <ImageIcon size={16} /> View Diagnosis
          </button>
          <button onClick={() => navigate(plan.isPest ? '/pests' : '/scan')} className="flex h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-[13.5px] font-semibold text-slate-800 hover:bg-slate-50">
            <Camera size={16} /> Scan Another
          </button>
        </div>
      </div>

      {/* problem picker (switch guide) */}
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
        {DISEASES.filter((d) => d.kind !== 'healthy').map((d) => (
          <button
            key={d.id}
            onClick={() => setParams({ disease: d.id })}
            className={clsx('shrink-0 rounded-full border px-3 py-1 text-[12.5px] font-medium', d.id === diseaseId ? 'border-forest-600 bg-forest-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50')}
          >
            {CROPS[d.crop].emoji} {d.name}
          </button>
        ))}
        {pestId && (
          <span className="shrink-0 rounded-full border border-forest-600 bg-forest-600 px-3 py-1 text-[12.5px] font-medium text-white">
            <Bug size={12} className="mr-1 inline" /> {plan.title}
          </span>
        )}
      </div>

      {/* summary strip */}
      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <section className="grid grid-cols-2 items-center gap-y-3 rounded-2xl border border-[#e7eee4] bg-white p-2 shadow-card sm:grid-cols-[auto_1fr_1.2fr_1fr_1fr] sm:divide-x sm:divide-slate-200">
          <div className="flex items-center gap-3 pr-4">
            <CropThumb crop={plan.crop} className="h-[57px] w-[95px] rounded-xl" />
          </div>
          <div className="px-4">
            <p className="text-[12px] text-slate-700">Crop</p>
            <p className="text-[17.5px] font-bold text-slate-900">{CROPS[plan.crop].name.split(' ')[0]}</p>
          </div>
          <div className="flex items-center gap-3 px-4">
            <Target size={27} className="shrink-0 text-forest-600" />
            <div className="min-w-0">
              <p className="text-[12px] text-slate-700">Detected Problem</p>
              <p className="truncate text-[17px] font-bold text-slate-900">{plan.title}</p>
              <p className="truncate text-[12.5px] italic text-slate-700">{plan.scientific}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-4">
            <Ring value={(scan?.confidence ?? 0) * 100} size={33} stroke={6} color="#1f7a3d" />
            <div>
              <p className="text-[12px] text-slate-700">Confidence</p>
              <p className="text-[17.5px] font-bold text-slate-900">{scan ? `${Math.round(scan.confidence * 100)}%` : '—'}</p>
            </div>
          </div>
          <div className="px-4">
            <p className="text-[12px] text-slate-700">Severity</p>
            <span className={clsx('mt-1 inline-block rounded-lg px-4 py-1 text-[16px] font-bold', SEV_BOX[scan?.severity ?? 'none'])}>
              {scan ? (scan.severity === 'none' ? 'None' : scan.severity[0].toUpperCase() + scan.severity.slice(1)) : '—'}
            </span>
          </div>
        </section>
        <section className="grid grid-cols-2 items-center divide-x divide-slate-200 rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
          <div className="flex items-center gap-3 pr-3">
            <Sprout size={23} className="shrink-0 text-forest-600" />
            <div>
              <p className="text-[12px] text-slate-700">Growth Stage</p>
              <p className="text-[15.5px] font-semibold text-slate-900">{field?.stageShort ?? '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 pl-4">
            <MapPin size={20} className="shrink-0 fill-forest-600 text-white" />
            <div>
              <p className="text-[12px] text-slate-700">Field</p>
              <p className="text-[15.5px] font-semibold text-slate-900">{field ? `Field ${field.code.slice(1)} (${field.area} acres)` : '—'}</p>
            </div>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        {/* workflow */}
        <section className="rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[18.5px] font-bold text-slate-900">IPM-First Treatment Workflow</h2>
            <ol className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-slate-800">
              <li className="flex items-center gap-1.5 rounded-full bg-[#eef6ec] px-2 py-1">
                <Num n={1} /> <span className="leading-tight">Cultural &<br className="hidden sm:block" /> Mechanical</span>
              </li>
              <ArrowRight size={15} className="text-forest-600" />
              <li className="flex items-center gap-1.5 rounded-full bg-[#eef6ec] px-2 py-1">
                <Num n={2} /> Biological
              </li>
              <ArrowRight size={15} className="text-forest-600" />
              <li className="flex items-center gap-1.5 rounded-full bg-[#fff2e6] px-2 py-1">
                <Num n={3} orange /> <span className="leading-tight">Chemical<br className="hidden sm:block" /> <small>(If needed)</small></span>
              </li>
            </ol>
          </div>
          {healthy && <p className="mb-3 rounded-xl bg-forest-50 p-3 text-sm text-forest-800">No treatment is needed for a healthy crop. Keep monitoring weekly.</p>}

          <div className="space-y-3">
            <Step n={1} icon={<Leaf size={19} />} title="Cultural & Mechanical Control" tag="Do First" items={plan.cultural} image={IMG.treatHowTo} imageLabel="How to do it" />
            {plan.biological.length > 0 && <Step n={2} icon={<FlaskConical size={19} />} title="Biological Control" tag="Next Step" items={plan.biological} image={IMG.treatBio} imageLabel="Learn More" />}

            {chem && (
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Num n={3} orange big />
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#fff2e6] text-[#f57c1f]">
                    <FlaskConical size={19} />
                  </span>
                  <h3 className="text-[16px] font-bold text-slate-900">Registered Chemical Control</h3>
                  <span className="rounded-full bg-[#fff2e6] px-2.5 py-0.5 text-[12px] font-semibold text-[#e8930c]">(If Needed)</span>
                </div>
                <p className="ml-0 mt-1 text-[13px] text-slate-700 sm:ml-[110px]">If the problem persists or severity increases, use a registered {chem.moaGroup.startsWith('IRAC') ? 'insecticide' : 'fungicide'}.</p>
                <div className="mt-3 grid gap-3 md:grid-cols-[100px_minmax(0,1fr)_220px]">
                  <img src={IMG.treatBottle} alt="Example product bottle" className="hidden h-[146px] w-[86px] object-contain md:block" />
                  <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-[12.5px]">
                    <Row icon={<Atom size={15} />} k="Active Ingredient" v={`${chem.activeIngredient} (${chem.formulation})`} />
                    <Row icon={<Droplet size={15} />} k="Label Dosage" v={chem.dosageText} sub={`(≈ ${Math.round(chem.dosageMlPerLitre * waterPerAcre)} ${chem.unit} per acre)`} />
                    <Row icon={<Clock size={15} />} k="Pre-Harvest Interval (PHI)" v={`${chem.phiDays} days`} />
                    <Row icon={<ShieldCheck size={15} />} k="Mode-of-Action Group" v={chem.moaGroup.replace(' – ', ' – ')} sub="(Use in rotation with a different group to prevent resistance)" />
                  </dl>
                  <div className="rounded-xl bg-[#fff4e8] p-3">
                    <p className="flex items-center gap-2 text-[13.5px] font-semibold text-[#e8730c]">
                      <HardHat size={17} /> Required PPE
                    </p>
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
            )}
          </div>
        </section>

        <div className="space-y-4">
          <LabelScanner expected={chem} problem={plan.title} />
          {chem && <SprayCalculator defaultArea={field?.area ?? 1} defaultDose={chem.dosageMlPerLitre} unit={chem.unit} />}
        </div>
      </div>

      {/* safety */}
      <section className="mt-4 grid gap-4 rounded-2xl border border-[#f5c99a] bg-gradient-to-r from-[#fff4e6] to-[#fff8ee] p-4 sm:p-5 lg:grid-cols-[auto_1fr_auto] lg:items-center lg:divide-x lg:divide-[#f2cfa6]">
        <h2 className="flex items-center gap-3 pr-6 text-[17.5px] font-bold text-[#c2410c]">
          <TriangleAlert size={37} className="fill-[#f59e0b] text-white" /> Safety & Compliance Notice
        </h2>
        <ul className="space-y-1 text-[13px] text-slate-800 lg:px-6">
          {[
            'Use only registered pesticides (according to the Department of Agriculture, Sri Lanka).',
            'Always follow the label dosage, PPE requirements, and pre-harvest interval (PHI).',
            'Do not use banned or off-label products.',
            'Keep pesticides away from children, food, and water sources.',
          ].map((s) => (
            <li key={s} className="flex gap-2">
              <Check size={15} className="mt-0.5 shrink-0 text-[#e8930c]" strokeWidth={3} /> {s}
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-3 lg:pl-6">
          <ShieldCheck size={41} className="shrink-0 text-[#e8730c]" strokeWidth={1.5} />
          <p className="text-[14.5px] font-semibold leading-snug text-[#c2410c]">
            Spray safely and responsibly
            <br />
            <span className="font-medium">for a healthy crop, a safe harvest, and a cleaner environment.</span>
          </p>
        </div>
      </section>
      <p className="mt-2 flex items-center gap-1.5 text-[12px] text-slate-500">
        <Info size={13} /> Dosages shown are sample data for the prototype. Always check the product label.
      </p>
    </div>
  );
}
