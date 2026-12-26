import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { MessageSquareText, Mic, X } from 'lucide-react';
import { NAV, SETTINGS_ITEM, type NavItem } from './nav';
import { useT } from '@/i18n/useT';
import { EvoAvatar } from '@/components/avatar/EvoAvatar';
import { IMG } from '@/data/assets';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg viewBox="0 0 64 64" className={compact ? 'h-10 w-10' : 'h-[45px] w-[45px]'} aria-hidden>
        <defs>
          <linearGradient id="logoLeaf" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#5fc04f" />
            <stop offset="1" stopColor="#b6ef7a" />
          </linearGradient>
        </defs>
        <path d="M8 56 C 6 28, 26 8, 58 6 C 58 36, 38 56, 8 56 Z" fill="url(#logoLeaf)" />
        <path d="M10 54 C 22 40, 34 28, 50 14" stroke="#0d3b26" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M2 62 C 8 52, 14 46, 22 42" stroke="#5fc04f" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
      <div className="leading-none">
        <div className={clsx('font-bold tracking-wide text-white', compact ? 'text-2xl' : 'text-[26.5px]')}>EVO</div>
        <div className={clsx('mt-1 font-medium text-white/90', compact ? 'text-[11px]' : 'text-[13px]')}>AI Crop Assistant</div>
      </div>
    </div>
  );
}

function Item({ item, onNavigate, dark }: { item: NavItem; onNavigate?: () => void; dark?: boolean }) {
  const t = useT();
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onNavigate}
      className={({ isActive }) =>
        clsx(
          'flex items-center gap-3 rounded-xl px-3.5 py-2 text-[13.5px] font-medium transition',
          isActive
            ? dark
              ? 'border border-holo-400/60 bg-forest-700/60 text-white shadow-[0_0_18px_rgba(62,240,192,.35)]'
              : 'bg-gradient-to-r from-[#3c9a3f] to-[#4fae47] text-white shadow-md'
            : 'text-white/90 hover:bg-white/10 hover:text-white',
        )
      }
    >
      <Icon size={18} strokeWidth={1.7} />
      <span className="truncate">{t(item.key)}</span>
    </NavLink>
  );
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const dark = pathname.startsWith('/assistant');
  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  return (
    <>
      <div className={clsx('fixed inset-0 z-40 bg-black/40 transition lg:hidden', open ? 'opacity-100' : 'pointer-events-none opacity-0')} onClick={onClose} />
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-50 flex w-[232px] flex-col overflow-hidden transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
          dark ? 'border-r border-holo-400/10 bg-[#041a13]' : 'bg-gradient-to-b from-[#0f4a2b] via-[#0d4226] to-[#0b3a21]',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        {/* photo at the bottom, fading into the green */}
        <img
          src={dark ? IMG.assistantLeft : IMG.sidebarBg}
          alt=""
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] w-full object-cover opacity-90 [mask-image:linear-gradient(to_top,black_55%,transparent)]"
        />

        <div className="relative flex items-center justify-between px-5 pb-4 pt-6">
          <Logo />
          <button className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 lg:hidden" onClick={onClose} aria-label="Close menu">
            <X size={17} />
          </button>
        </div>
        <div className="relative mx-4 mb-4 h-px bg-white/15" />

        <nav className="relative flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {NAV.map((item) => (
            <Item key={item.to} item={item} onNavigate={onClose} dark={dark} />
          ))}
          <div className="mx-2 my-3 h-px bg-white/15" />
          <Item item={SETTINGS_ITEM} onNavigate={onClose} dark={dark} />
        </nav>

        {!dark && (
          <div className="relative mx-4 mb-5 rounded-2xl border border-white/15 bg-[#0b3a22]/70 px-3 pb-4 pt-3 text-center backdrop-blur-sm">
            <EvoAvatar size={90} className="mx-auto -mt-1" />
            <p className="mt-1 text-[18.5px] font-bold text-white">{t('evo.ask')}</p>
            <p className="text-[12px] leading-snug text-white/85">Have a farming question? Ask me anything…</p>
            <div className="mt-3 flex justify-center gap-3">
              <button onClick={() => go('/assistant?voice=1')} className="grid h-10 w-[62px] place-items-center rounded-full bg-[#2f9a3f] text-white shadow-lg hover:bg-[#36ad48]" aria-label={t('evo.talk')}>
                <Mic size={19} />
              </button>
              <button onClick={() => go('/assistant')} className="grid h-10 w-[62px] place-items-center rounded-full bg-[#2f9a3f] text-white shadow-lg hover:bg-[#36ad48]" aria-label="Chat with EVO">
                <MessageSquareText size={18} />
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
