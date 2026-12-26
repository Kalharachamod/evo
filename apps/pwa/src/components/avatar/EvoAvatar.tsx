import { clsx } from 'clsx';
import { IMG } from '@/data/assets';

export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'alert';

interface Props {
  state?: AvatarState;
  size?: number;
  className?: string;
  /** 0..1 speech energy from TTS word boundaries; drives the glow while speaking */
  energy?: number;
  /** Show the animated holographic rings around the portrait */
  rings?: boolean;
}

const RING: Record<AvatarState, string> = {
  idle: '#3ef0c0',
  listening: '#5cf3cf',
  thinking: '#7fd6ff',
  speaking: '#3ef0c0',
  alert: '#ff6b5e',
};

/**
 * EVO's face (portrait from the UI design) with live holographic effects:
 * rotating rings, listening pulses, faster rings while thinking, a talking
 * motion + energy glow while speaking, and a red tint on alerts.
 */
export function EvoAvatar({ state = 'idle', size = 160, className, energy = 0, rings = true }: Props) {
  const ring = RING[state];
  const glow = state === 'speaking' ? 0.45 + energy * 0.4 : state === 'listening' ? 0.6 : 0.35;

  return (
    <div className={clsx('relative shrink-0 select-none', className)} style={{ width: size, height: size }} role="img" aria-label={`EVO assistant – ${state}`}>
      <div
        className="absolute inset-[4%] rounded-full blur-2xl transition-all duration-300"
        style={{ background: ring, opacity: glow }}
      />
      {state === 'listening' && (
        <>
          <div className="absolute inset-[3%] animate-pulse-ring rounded-full border-2" style={{ borderColor: ring }} />
          <div className="absolute inset-[3%] animate-pulse-ring rounded-full border-2 [animation-delay:.8s]" style={{ borderColor: ring }} />
        </>
      )}

      <div
        className="absolute inset-[7%] overflow-hidden rounded-full border-2 bg-forest-950"
        style={{ borderColor: ring, boxShadow: `0 0 ${12 + glow * 24}px ${ring}` }}
      >
        <img
          src={IMG.evoPortrait}
          alt=""
          draggable={false}
          className={clsx('h-full w-full scale-[1.08] object-cover object-[50%_30%]', state === 'speaking' && 'animate-talk')}
        />
        {state === 'alert' && <div className="absolute inset-0 bg-red-500/25 mix-blend-multiply" />}
        {state === 'thinking' && <div className="absolute inset-0 animate-pulse bg-sky-300/10" />}
      </div>

      {rings && (
        <svg viewBox="0 0 200 200" className="pointer-events-none absolute inset-0" aria-hidden>
          <circle cx="100" cy="100" r="97" fill="none" stroke={ring} strokeOpacity=".3" strokeWidth=".8" />
          <circle
            cx="100" cy="100" r="95" fill="none" stroke={ring} strokeWidth="1.8" strokeDasharray="40 16 6 16" strokeLinecap="round"
            className={state === 'thinking' ? 'animate-spin-fast' : 'animate-spin-slow'}
            style={{ transformOrigin: '100px 100px' }}
          />
          <circle
            cx="100" cy="100" r="99" fill="none" stroke={ring} strokeOpacity=".55" strokeWidth=".8" strokeDasharray="3 7"
            className={state === 'thinking' ? 'animate-spin-fast-rev' : 'animate-spin-slower'}
            style={{ transformOrigin: '100px 100px' }}
          />
        </svg>
      )}
    </div>
  );
}
