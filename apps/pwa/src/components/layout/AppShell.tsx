import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { MobileNav } from './MobileNav';
import { OfflineBanner } from './OfflineBanner';
import { Toaster } from '@/components/Toast';
import { BANNERS } from '@/data/assets';
import { usePestQueueRunner } from '@/lib/pestQueue';
import { useWeatherSync } from '@/lib/weather';
import { cloudEnabled, useCloudSync } from '@/lib/auth';

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false);
  usePestQueueRunner(); // checks pest photos saved while offline, once the AI is reachable
  useWeatherSync(); // real weather for the farmer's district
  useCloudSync(); // keeps the farmer's account (Supabase) up to date
  const { pathname } = useLocation();
  const immersive = pathname.startsWith('/assistant');
  const banner = BANNERS[pathname];

  const registered = useAppStore((s) => !!s.profile);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // not signed in: sign in (or create an account) first
  if (!registered) return <Navigate to={cloudEnabled ? '/login' : '/signup'} replace />;

  return (
    <div className="flex min-h-screen bg-[#f3f7f1]">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />
      <div className="relative flex min-w-0 flex-1 flex-col">
        {!immersive && banner && (
          <img
            src={banner}
            alt=""
            aria-hidden
            className="pointer-events-none absolute right-0 top-0 hidden h-[185px] w-[62%] object-cover object-right [mask-image:linear-gradient(to_right,transparent,black_35%),linear-gradient(to_bottom,black_70%,transparent)] [mask-composite:intersect] lg:block"
          />
        )}
        {!immersive && <Topbar onMenu={() => setMenuOpen(true)} />}
        <OfflineBanner />
        <main className={immersive ? 'relative flex-1' : 'relative flex-1 px-4 pb-28 pt-3 sm:px-5 lg:px-7 lg:pb-8'}>
          <Outlet context={{ openMenu: () => setMenuOpen(true) }} />
        </main>
      </div>
      <MobileNav onMore={() => setMenuOpen(true)} />
      <Toaster />
    </div>
  );
}
