import { useEffect, useState } from 'react';
import { Droplet, FlaskConical, Info } from 'lucide-react';
import { ACRE_IN_HA, sprayMix } from '@/lib/analysis';

const WATER_PER_ACRE = 400;

export function SprayCalculator({ defaultArea, defaultDose, unit = 'ml' }: { defaultArea: number; defaultDose: number; unit?: 'ml' | 'g' }) {
  const [area, setArea] = useState(String(defaultArea));
  const [areaUnit, setAreaUnit] = useState<'acres' | 'ha'>('acres');
  const [dose, setDose] = useState(String(defaultDose));

  useEffect(() => setDose(String(defaultDose)), [defaultDose]);
  useEffect(() => setArea(String(defaultArea)), [defaultArea]);

  const a = parseFloat(area) || 0;
  const acres = areaUnit === 'acres' ? a : a / ACRE_IN_HA;
  const d = parseFloat(dose) || 0;
  const { waterL, product } = sprayMix(acres, d, WATER_PER_ACRE);

  return (
    <section id="spray" className="scroll-mt-20 rounded-2xl border border-[#e7eee4] bg-white p-4 shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2.5 text-[16px] font-bold text-slate-900">
          <Droplet size={20} className="fill-forest-600 text-forest-600" /> Spray Calculator
        </h2>
        <span title={`Water volume assumed: ${WATER_PER_ACRE} L per acre. Always follow the product label.`} className="text-slate-700">
          <Info size={16} />
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-4 text-[13px] font-semibold text-slate-900">
        <label>
          Field Area
          <div className="mt-1.5 flex h-10 rounded-xl border border-slate-300">
            <input inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} className="w-full min-w-0 rounded-l-xl px-3 text-[13.5px] font-normal outline-none" />
            <select value={areaUnit} onChange={(e) => setAreaUnit(e.target.value as 'acres' | 'ha')} className="rounded-r-xl border-l border-slate-300 bg-white px-2 text-[13px] font-normal">
              <option value="acres">acres</option>
              <option value="ha">ha</option>
            </select>
          </div>
        </label>
        <label>
          Label Dosage
          <div className="mt-1.5 flex h-10 rounded-xl border border-slate-300">
            <input inputMode="decimal" value={dose} onChange={(e) => setDose(e.target.value)} className="w-full min-w-0 rounded-l-xl px-3 text-[13.5px] font-normal outline-none" />
            <span className="grid place-items-center rounded-r-xl border-l border-slate-300 px-2 text-[13px] font-normal">{unit} / litre</span>
          </div>
        </label>
      </div>
      <div className="mt-4 grid grid-cols-2 divide-x divide-forest-200 rounded-xl bg-[#e8f5e4] p-4">
        <div className="flex gap-2.5 pr-3">
          <FlaskConical size={20} className="mt-1 shrink-0 text-forest-700" />
          <div>
            <p className="text-[13px] font-medium text-slate-800">Total Product</p>
            <p className="text-[20.5px] font-bold leading-tight text-slate-900">
              {product.toFixed(product < 10 ? 1 : 0)} {unit}
            </p>
            <p className="text-[12px] text-slate-700">
              ({d} {unit}/L × {Math.round(waterL)} L)
            </p>
          </div>
        </div>
        <div className="flex gap-2.5 pl-4">
          <Droplet size={20} className="mt-1 shrink-0 text-forest-700" />
          <div>
            <p className="text-[13px] font-medium text-slate-800">Total Water</p>
            <p className="text-[20.5px] font-bold leading-tight text-slate-900">{Math.round(waterL)} litres</p>
            <p className="text-[12px] text-slate-700">(≈ {WATER_PER_ACRE} L per acre)</p>
          </div>
        </div>
      </div>
    </section>
  );
}
