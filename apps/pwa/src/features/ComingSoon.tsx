import { Link, useLocation } from 'react-router-dom';
import { Construction } from 'lucide-react';
import { NAV, SETTINGS_ITEM } from '@/components/layout/nav';
import { useT } from '@/i18n/useT';
import { Card } from '@/components/ui';

const PHASE: Record<string, string> = {
  '/tasks': 'Phase 3 – Farm management',
  '/weather': 'Phase 3 – Weather & disease-risk alerts',
  '/expenses': 'Phase 3 – Farm management',
  '/market': 'Phase 5 – Market price tracker',
  '/knowledge': 'Phase 4 – Knowledge base (RAG)',
  '/settings': 'Phase 6',
};

export function ComingSoon() {
  const t = useT();
  const { pathname } = useLocation();
  const item = [...NAV, SETTINGS_ITEM].find((n) => n.to === pathname);
  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <Construction size={34} className="mx-auto text-amber-500" />
      <h1 className="mt-3 text-2xl font-bold text-forest-950">{item ? t(item.key) : 'Page not found'}</h1>
      <p className="mt-2 text-slate-600">{item ? `This screen is planned for ${PHASE[pathname] ?? 'a later phase'}. A preview of it already appears on My Farm and the Dashboard.` : "We couldn't find that page."}</p>
      <Link to="/" className="mt-5 inline-block rounded-xl bg-forest-600 px-5 py-2.5 text-sm font-semibold text-white">
        Back to Dashboard
      </Link>
    </Card>
  );
}
