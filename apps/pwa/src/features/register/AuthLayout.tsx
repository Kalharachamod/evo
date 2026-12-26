import { clsx } from 'clsx';
import { Logo } from '@/components/layout/Sidebar';
import { useAppStore } from '@/store/useAppStore';
import { LANGS } from '@/i18n/strings';

/** Shared frame for Sign in, Sign up and Edit profile: logo, language switch, white card. */
export function AuthLayout({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  const lang = useAppStore((s) => s.lang);
  const setLang = useAppStore((s) => s.setLang);
  return (
    <div className="min-h-screen bg-[#f3f7f1] px-4 py-6 sm:py-10">
      <div className={clsx('mx-auto', wide ? 'max-w-[560px]' : 'max-w-[440px]')}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="rounded-2xl bg-[#0d3b26] px-4 py-2">
            <Logo />
          </div>
          <div className="flex gap-1 rounded-full border border-slate-200 bg-white p-1">
            {LANGS.map((l) => (
              <button key={l.id} type="button" onClick={() => setLang(l.id)} className={clsx('rounded-full px-3 py-1 text-[13px] font-medium', l.id === lang ? 'bg-forest-600 text-white' : 'text-slate-700')}>
                {l.label}
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-[#e7eee4] bg-white p-5 shadow-card sm:p-7">{children}</div>
      </div>
    </div>
  );
}

export const authInput = 'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-[14.5px] outline-none ring-forest-200 focus:border-forest-500 focus:ring-2';
export const authLabel = 'mb-1 flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-900';
