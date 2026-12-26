import { useRef, useState } from 'react';
import { CheckCircle2, FileText, Info, RefreshCw, ScanLine } from 'lucide-react';
import { IMG } from '@/data/assets';
import type { ChemicalControl } from '@/types';

/**
 * Pesticide label scanner.
 * Demo: shows the example label from the design; a photo you take replaces the image.
 * Production: OCR on the backend + lookup in the registered-pesticide database.
 */
export function LabelScanner({ expected, problem }: { expected?: ChemicalControl; problem: string }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [img, setImg] = useState<string>(IMG.labelPhoto);
  const [busy, setBusy] = useState(false);

  const onFile = (f?: File) => {
    if (!f) return;
    setImg(URL.createObjectURL(f));
    setBusy(true);
    window.setTimeout(() => setBusy(false), 1100);
  };

  const isInsecticide = expected?.moaGroup.startsWith('IRAC');
  const rows: [string, React.ReactNode][] = expected
    ? [
        ['Product', isInsecticide ? `${expected.activeIngredient.split(' ')[0]} ${expected.formulation}` : 'Amistar® 250 SC'],
        ['Active Ingredient', expected.activeIngredient],
        ['Type', isInsecticide ? 'Insecticide' : 'Fungicide'],
        [
          'Suitable For',
          <span className="inline-flex items-center gap-1.5">
            {problem} <CheckCircle2 size={15} className="fill-forest-600 text-white" />
          </span>,
        ],
        ['PHI', `${expected.phiDays} days`],
        ['MOA Group', expected.moaGroup.split(' – ')[0] + (expected.moaGroup.includes('QoI') ? ' (QoI)' : '')],
      ]
    : [];

  return (
    <section className="rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 text-[16px] font-bold text-slate-900">
          <ScanLine size={20} className="text-forest-600" /> Pesticide Label Scanner
        </h2>
        <span className="flex items-center gap-1 text-[12.5px] text-slate-700" title="Take a photo of a pesticide label. EVO reads it and checks it against the registered pesticide list.">
          <Info size={14} /> How it works?
        </span>
      </div>
      <div className="mt-3 grid grid-cols-[140px_1fr] gap-3">
        <button onClick={() => fileRef.current?.click()} className="relative h-[148px] overflow-hidden rounded-xl bg-slate-100" aria-label="Scan a pesticide label">
          <img src={img} alt="Pesticide label" className="h-full w-full object-cover" />
          {busy && <div className="absolute inset-x-0 top-0 h-1 animate-scan bg-holo-400" />}
        </button>
        <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        <div className="min-w-0 text-[12px]">
          {busy ? (
            <p className="text-slate-500">Reading label…</p>
          ) : expected ? (
            <>
              <p className="mb-2 flex items-center gap-1.5 rounded-lg bg-[#eaf6e7] px-2.5 py-1.5 text-[13px] font-semibold text-slate-900">
                <CheckCircle2 size={16} className="text-forest-600" /> Label Detected
              </p>
              <dl className="grid grid-cols-[auto_8px_1fr] gap-x-1.5 gap-y-1">
                {rows.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="font-semibold text-slate-900">{k}</dt>
                    <span className="text-slate-500">:</span>
                    <dd className="truncate text-slate-800">{v}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : (
            <p className="text-amber-700">No registered chemical is recommended for this problem in the demo database. Ask your agriculture officer.</p>
          )}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-[140px_1fr] gap-3">
        <button onClick={() => fileRef.current?.click()} className="flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-[13px] font-semibold text-slate-800 hover:bg-slate-50">
          <RefreshCw size={16} /> Rescan
        </button>
        <button disabled={!expected} className="flex h-10 items-center justify-center gap-2 rounded-xl bg-[#11683a] text-[13px] font-semibold text-white hover:bg-[#0d5a31] disabled:opacity-50">
          <FileText size={16} /> View Full Label Info
        </button>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">Demo: label reading (OCR) and the registered-pesticide check will run on the backend.</p>
    </section>
  );
}
