import type { Scan } from '@/types';
import { DISEASE_BY_ID } from '@/data/diseases';
import { CROPS } from '@/data/crops';

/** Display name of a scan result (AI name, known disease, or a clear "not diagnosed"). */
export function scanTitle(s: Scan) {
  if (s.status === 'not_plant') return 'Not a crop photo';
  if (s.status === 'undiagnosed') return 'Not diagnosed (AI offline)';
  return s.name ?? DISEASE_BY_ID[s.diseaseId]?.name ?? 'Unknown problem';
}

/** Where tapping a scan should go: the treatment guide if we know the problem, otherwise ask EVO. */
export function scanLink(s: Scan) {
  if (DISEASE_BY_ID[s.diseaseId]) return `/treatment?disease=${s.diseaseId}&scan=${s.id}`;
  if (s.name && s.status !== 'healthy') return `/assistant?q=${encodeURIComponent(`How do I treat ${s.name} on my ${CROPS[s.crop].name.toLowerCase()}?`)}`;
  return '/scan';
}
