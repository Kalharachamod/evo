import { useRef, useState, type PointerEvent } from 'react';
import { ChevronsLeftRight, Image as ImageIcon, ScanSearch } from 'lucide-react';

/** Draggable before/after comparison (original photo vs heat-map). */
export function BeforeAfter({ before, after, analysing }: { before: string; after?: string; analysing?: boolean }) {
  const [pos, setPos] = useState(50);
  const ref = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const move = (e: PointerEvent) => {
    if (!dragging.current || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    setPos(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
  };

  return (
    <div
      ref={ref}
      className="relative aspect-square w-full touch-none xl:aspect-[16/10] 2xl:aspect-square overflow-hidden rounded-2xl bg-forest-950"
      onPointerDown={(e) => {
        dragging.current = true;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={() => (dragging.current = false)}
    >
      <img src={before} alt="Original crop photo" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      {after && (
        <img src={after} alt="Heat-map of affected area" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 0 0 ${pos}%)` }} draggable={false} />
      )}

      <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-lg bg-black/55 px-2.5 py-1 text-[12.5px] font-medium text-white backdrop-blur">
        <ImageIcon size={14} /> Original
      </span>
      {after && (
        <>
          <span className="absolute right-3 top-3 flex items-center gap-1.5 rounded-lg bg-forest-800/80 px-2.5 py-1 text-[12.5px] font-medium text-white backdrop-blur">
            <ScanSearch size={14} /> Heat-map
          </span>
          <div className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white" style={{ left: `${pos}%` }}>
            <span className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-slate-800 shadow-lg">
              <ChevronsLeftRight size={17} />
            </span>
          </div>
        </>
      )}

      {analysing && (
        <div className="absolute inset-0 grid place-items-center bg-forest-950/40 backdrop-blur-[2px]">
          <div className="absolute inset-x-0 h-1 animate-scan bg-holo-400 shadow-glow" />
          <span className="rounded-full bg-black/60 px-4 py-2 text-sm font-medium text-white">Analysing image…</span>
        </div>
      )}
    </div>
  );
}
