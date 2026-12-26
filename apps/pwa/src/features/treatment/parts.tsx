import { clsx } from 'clsx';
import { BookOpen, Footprints, Glasses, Hand, HardHat, Info, PlayCircle, Shirt } from 'lucide-react';

export const PPE = [
  { icon: Hand, label: 'Gloves (chemical resistant)' },
  { icon: HardHat, label: 'Face mask / respirator' },
  { icon: Glasses, label: 'Goggles / eye protection' },
  { icon: Shirt, label: 'Long-sleeved clothing' },
  { icon: Footprints, label: 'Boots' },
];

export function Num({ n, orange, big }: { n: number; orange?: boolean; big?: boolean }) {
  return (
    <span className={clsx('grid shrink-0 place-items-center rounded-full font-bold text-white', orange ? 'bg-[#f57c1f]' : 'bg-[#1f8a3c]', big ? 'h-10 w-10 text-[17px]' : 'h-7 w-7 text-[13px]')}>{n}</span>
  );
}

export function Step({ n, icon, title, tag, items, image, imageLabel }: { n: number; icon: React.ReactNode; title: string; tag: string; items: string[]; image?: string; imageLabel?: string }) {
  return (
    <div className={clsx('grid gap-3 rounded-xl border border-slate-200 p-4', image && 'md:grid-cols-[minmax(0,1fr)_222px] md:items-center')}>
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <Num n={n} big />
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[#eef6ec] text-forest-600">{icon}</span>
          <h3 className="text-[16px] font-bold text-slate-900">{title}</h3>
          <span className="rounded-full bg-[#e3f3df] px-2.5 py-0.5 text-[12px] font-semibold text-forest-700">{tag}</span>
        </div>
        <ul className="mt-2 space-y-0.5 text-[13px] text-slate-800 sm:pl-[110px]">
          {items.map((i) => (
            <li key={i} className="flex gap-2">
              <span>•</span> {i}
            </li>
          ))}
        </ul>
      </div>
      {image && (
        <div className="relative hidden overflow-hidden rounded-xl md:block">
          <img src={image} alt="" className="h-[90px] w-full object-cover" />
          <button className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[12px] font-medium text-slate-800 shadow">
            {imageLabel === 'How to do it' ? <PlayCircle size={14} /> : <BookOpen size={14} />} {imageLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function Row({ icon, k, v, sub }: { icon: React.ReactNode; k: string; v: string; sub?: string }) {
  return (
    <div className="grid grid-cols-[22px_1fr] gap-x-2 px-3 py-2 sm:grid-cols-[22px_175px_1fr_18px]">
      <span className="text-forest-600">{icon}</span>
      <dt className="font-semibold text-slate-900">{k}</dt>
      <dd className="col-span-2 text-slate-800 sm:col-span-1">
        {v}
        {sub && <span className="block text-[12px] text-slate-600">{sub}</span>}
      </dd>
      <Info size={15} className="hidden text-slate-500 sm:block" />
    </div>
  );
}
