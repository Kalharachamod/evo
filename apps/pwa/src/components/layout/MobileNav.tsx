import { NavLink } from 'react-router-dom';
import { clsx } from 'clsx';
import { Camera, Home, LayoutGrid, Map } from 'lucide-react';
import { useT } from '@/i18n/useT';
import { EvoAvatar } from '@/components/avatar/EvoAvatar';

/** Bottom tab bar for phones (hidden on desktop, where the sidebar is shown). */
export function MobileNav({ onMore }: { onMore: () => void }) {
  const t = useT();
  const tab = (isActive: boolean) => clsx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium', isActive ? 'text-forest-700' : 'text-slate-500');

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-md items-end">
        <NavLink to="/" end className={({ isActive }) => tab(isActive)}>
          <Home size={19} /> {t('nav.home')}
        </NavLink>
        <NavLink to="/scan" className={({ isActive }) => tab(isActive)}>
          <Camera size={19} /> {t('nav.scanShort')}
        </NavLink>
        <NavLink to="/assistant" className="flex flex-1 flex-col items-center pb-1.5 text-[11px] font-semibold text-forest-800" aria-label="EVO assistant">
          <span className="-mt-7 rounded-full bg-forest-950 p-0.5 shadow-glow">
            <EvoAvatar size={45} rings={false} />
          </span>
          EVO
        </NavLink>
        <NavLink to="/farm" className={({ isActive }) => tab(isActive)}>
          <Map size={19} /> {t('nav.farmShort')}
        </NavLink>
        <button onClick={onMore} className={tab(false)}>
          <LayoutGrid size={19} /> {t('nav.more')}
        </button>
      </div>
    </nav>
  );
}
