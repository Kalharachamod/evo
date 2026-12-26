import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FlaskConical } from 'lucide-react';
import type { CropId, FieldStatus, Severity } from '@/types';
import { CROPS } from '@/data/crops';
import { CROP_PHOTO, DISEASE_PHOTO } from '@/data/assets';
import type { Scan } from '@/types';

/** Best image for a scan: the user's photo, else a reference photo of the disease. */
export const scanImage = (s: Pick<Scan, 'thumb' | 'diseaseId' | 'crop'>) => s.thumb || DISEASE_PHOTO[s.diseaseId] || CROP_PHOTO[s.crop];
import { useT } from '@/i18n/useT';

export function Card({ className, children, id }: { className?: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className={clsx('scroll-mt-20 rounded-2xl border border-forest-100/70 bg-white shadow-card', className)}>
      {children}
    </section>
  );
}

export function CardHeader({
  icon,
  title,
  action,
  to,
  subtitle,
}: {
  icon?: ReactNode;
  title: ReactNode;
  action?: ReactNode;
  to?: string;
  subtitle?: ReactNode;
}) {
  const t = useT();
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <span className="shrink-0 text-forest-600">{icon}</span>}
        <div className="min-w-0">
          <h2 className="truncate text-[13.5px] font-semibold text-forest-950 sm:text-base">{title}</h2>
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action ??
        (to && (
          <Link to={to} className="flex shrink-0 items-center gap-1 text-xs font-medium text-forest-700 hover:text-forest-900">
            {t('common.viewAll')} <ArrowRight size={14} />
          </Link>
        ))}
    </div>
  );
}

const SEVERITY_STYLE: Record<Severity, string> = {
  none: 'bg-forest-100 text-forest-700',
  low: 'bg-forest-100 text-forest-700',
  medium: 'bg-amber-100 text-amber-700',
  high: 'bg-red-100 text-red-600',
};
const SEVERITY_LABEL: Record<Severity, string> = { none: 'Healthy', low: 'Low', medium: 'Medium', high: 'High' };

export function SeverityBadge({ severity, suffix, className }: { severity: Severity; suffix?: string; className?: string }) {
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', SEVERITY_STYLE[severity], className)}>
      {SEVERITY_LABEL[severity]}
      {suffix}
    </span>
  );
}

const STATUS: Record<FieldStatus, { label: string; cls: string; bar: string }> = {
  healthy: { label: 'Healthy', cls: 'bg-forest-100 text-forest-700', bar: 'bg-forest-500' },
  monitoring: { label: 'Monitoring', cls: 'bg-sky-100 text-sky-700', bar: 'bg-sky-500' },
  'medium-risk': { label: 'Medium Risk', cls: 'bg-amber-100 text-amber-700', bar: 'bg-amber-500' },
  attention: { label: 'Attention', cls: 'bg-red-100 text-red-600', bar: 'bg-red-500' },
};

export function StatusBadge({ status }: { status: FieldStatus }) {
  return <span className={clsx('inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS[status].cls)}>{STATUS[status].label}</span>;
}

export const statusBar = (s: FieldStatus) => STATUS[s].bar;

export function healthColor(h: number) {
  if (h >= 85) return 'bg-forest-500';
  if (h >= 70) return 'bg-amber-500';
  return 'bg-red-500';
}

export function ProgressBar({ value, className, barClass }: { value: number; className?: string; barClass?: string }) {
  return (
    <div className={clsx('h-2 w-full overflow-hidden rounded-full bg-slate-100', className)}>
      <div className={clsx('h-full rounded-full transition-all', barClass ?? healthColor(value))} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Ring({ value, size = 56, stroke = 6, color = '#1f7a3d', children }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#e3efe5" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(100, value) / 100)}
          style={{ transition: 'stroke-dashoffset .8s ease' }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center">{children}</div>}
    </div>
  );
}

/** Crop thumbnail: given image, else the crop photo, else a coloured tile with the crop emoji. */
export function CropThumb({ crop, src, className }: { crop: CropId; src?: string; className?: string }) {
  const meta = CROPS[crop];
  const img = src || CROP_PHOTO[crop];
  if (img) return <img src={img} alt={meta.name} className={clsx('rounded-xl object-cover', className)} loading="lazy" />;
  return (
    <div
      className={clsx('grid place-items-center rounded-xl text-2xl', className)}
      style={{ background: `linear-gradient(135deg, ${meta.colors[0]}, ${meta.colors[1]})` }}
      aria-label={meta.name}
    >
      <span className="drop-shadow">{meta.emoji}</span>
    </div>
  );
}

export function IconTile({ children, tone = 'green', className }: { children: ReactNode; tone?: 'green' | 'amber' | 'red' | 'sky' | 'slate'; className?: string }) {
  const tones = {
    green: 'bg-forest-50 text-forest-600',
    amber: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-500',
    sky: 'bg-sky-50 text-sky-600',
    slate: 'bg-slate-100 text-slate-600',
  };
  return <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-xl', tones[tone], className)}>{children}</span>;
}

export function PageHeader({ icon, title, subtitle, actions }: { icon?: ReactNode; title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3.5">
        {icon && <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-forest-600 text-white shadow-card sm:h-14 sm:w-14">{icon}</span>}
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-forest-950 sm:text-2xl lg:text-[22px]">{title}</h1>
          {subtitle && <p className="text-sm text-slate-600">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Button({
  children,
  variant = 'primary',
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'outline' | 'accent' | 'ghost' }) {
  const v = {
    primary: 'bg-forest-600 text-white hover:bg-forest-700 shadow-sm',
    accent: 'bg-orange-500 text-white hover:bg-orange-600 shadow-sm',
    outline: 'border border-forest-200 bg-white text-forest-800 hover:bg-forest-50',
    ghost: 'text-forest-700 hover:bg-forest-50',
  }[variant];
  return (
    <button
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50',
        v,
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function DemoNotice({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
      <FlaskConical size={14} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
