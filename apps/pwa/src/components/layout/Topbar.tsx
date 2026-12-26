import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Check, ChevronDown, Globe, Menu, Mic, Search } from 'lucide-react';
import { clsx } from 'clsx';
import { useAppStore } from '@/store/useAppStore';
import { LANGS } from '@/i18n/strings';
import { useT } from '@/i18n/useT';
import { USER } from '@/data/farm';
import { useRiskAlerts } from '@/lib/farm';
import { IMG } from '@/data/assets';

export function LanguageMenu({ dark = false }: { dark?: boolean }) {
  const lang = useAppStore((s) => s.lang);
  const setLang = useAppStore((s) => s.setLang);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);

  const current = LANGS.find((l) => l.id === lang)!;
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className={clsx(
          'flex h-10 items-center gap-2 rounded-full border px-4 text-[13.5px] font-medium shadow-sm',
          dark ? 'border-white/20 bg-white/5 text-white' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
        )}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <Globe size={16} />
        <span>{current.id === 'en' ? 'EN' : current.label}</span>
        <ChevronDown size={15} />
      </button>
      {open && (
        <ul role="listbox" className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-xl border border-slate-100 bg-white py-1 text-[13.5px] shadow-lg">
          {LANGS.map((l) => (
            <li key={l.id}>
              <button
                className={clsx('flex w-full items-center justify-between px-4 py-2 text-left text-slate-700 hover:bg-forest-50', l.id === lang && 'bg-forest-50')}
                onClick={() => {
                  setLang(l.id);
                  setOpen(false);
                }}
              >
                {l.label}
                {l.id === lang && <Check size={15} className="text-forest-600" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const t = useT();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const profile = useAppStore((s) => s.profile);
  const alerts = useRiskAlerts();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    navigate(`/assistant?q=${encodeURIComponent(q.trim())}`);
    setQ('');
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md lg:static lg:bg-transparent lg:backdrop-blur-0">
      <div className="flex items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-5 lg:justify-end lg:px-7 lg:pt-3">
        <button className="rounded-lg p-2 text-forest-800 hover:bg-forest-50 lg:hidden" onClick={onMenu} aria-label="Open menu">
          <Menu size={19} />
        </button>
        <form onSubmit={submit} className="relative min-w-0 flex-1 lg:max-w-[420px]">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('search.placeholder')}
            className="h-10 w-full rounded-full border border-slate-200 bg-white pl-11 pr-11 text-[13.5px] shadow-sm outline-none ring-forest-200 placeholder:text-slate-500 focus:border-forest-400 focus:ring-2"
          />
          <button
            type="button"
            onClick={() => navigate('/assistant?voice=1')}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full p-2 text-slate-600 hover:bg-forest-50"
            aria-label="Speak to EVO"
          >
            <Mic size={15} />
          </button>
        </form>
        <div className="flex items-center gap-1.5 sm:gap-3">
          <div className="hidden sm:block">
            <LanguageMenu />
          </div>
          <button className="relative rounded-full p-2 text-slate-700 hover:bg-white/70" aria-label={`${alerts.length} risk alerts`} onClick={() => navigate('/farm')}>
            <Bell size={20} />
            {alerts.length > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500" />}
          </button>
          <button onClick={() => navigate('/profile')} title="Your profile and log out" className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 lg:bg-white/85 lg:pr-3 lg:shadow-sm lg:backdrop-blur hover:bg-white">
            <img src={IMG.user} alt="" className="h-10 w-10 rounded-full border-2 border-white object-cover shadow" />
            <span className="hidden text-left leading-tight md:block">
              <span className="block text-[13.5px] font-semibold text-slate-800">{profile?.name ?? USER.name}</span>
              <span className="block text-xs text-slate-500">{profile ? `${profile.district}, ${profile.country}` : USER.role}</span>
            </span>
            <ChevronDown size={16} className="hidden text-slate-600 md:block" />
          </button>
        </div>
      </div>
    </header>
  );
}
