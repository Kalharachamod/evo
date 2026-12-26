import { useAppStore } from '@/store/useAppStore';

/** The farmer's country and organic choice (from registration), sent with every AI request. */
export function farmerRules() {
  const { profile, country, organicOnly } = useAppStore.getState();
  return { country: profile?.country ?? country, organic_only: profile?.organicOnly ?? organicOnly };
}
