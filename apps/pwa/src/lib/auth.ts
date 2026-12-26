import { useEffect } from 'react';
import { cloudEnabled, supabase } from '@/lib/supabase';
import { DIAL } from '@/data/countries';
import { useAppStore } from '@/store/useAppStore';
import type { CropId, FarmerProfile, Lang } from '@/types';

/**
 * Farmer login with phone number + 6-digit PIN, using Supabase Auth.
 * Supabase's password login needs an email, so the phone number is turned into a private login name
 * (94771234567@phone.evo-farm.app). No email is ever sent; "Confirm email" must be off in Supabase.
 */
const LOGIN_DOMAIN = 'phone.evo-farm.app';

/** "077 123 4567" + Sri Lanka → "94771234567" (no +, no leading 0). */
export function intlPhone(country: string, phone: string) {
  let d = phone.replace(/[^\d+]/g, '');
  const dial = DIAL[country] ?? '';
  if (d.startsWith('+')) return d.slice(1);
  if (d.startsWith('00')) return d.slice(2);
  if (dial && d.startsWith(dial) && d.length > dial.length + 7) return d; // already has the country code
  d = d.replace(/^0+/, '');
  return dial + d;
}

const loginName = (intl: string) => `${intl}@${LOGIN_DOMAIN}`;

export const validPin = (pin: string) => /^\d{6}$/.test(pin);

/** Plain-language messages for Supabase errors. */
function friendly(e: { message?: string; status?: number } | null, fallback: string) {
  const m = e?.message ?? '';
  if (/invalid login credentials/i.test(m)) return 'Wrong phone number or PIN.';
  if (/already registered|already exists/i.test(m)) return 'This phone number already has an EVO account. Please sign in instead.';
  if (/email not confirmed/i.test(m)) return 'This account is not activated. Ask the EVO admin to turn off "Confirm email" in Supabase.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Please wait a few minutes and try again.';
  if (/fetch|network/i.test(m) || !navigator.onLine) return 'No internet connection. Please connect and try again.';
  return m || fallback;
}

interface ProfileRow {
  id: string;
  name: string;
  phone: string;
  country: string;
  district: string;
  crops: string[];
  organic_only: boolean;
  lang: Lang;
  lat: number | null;
  lng: number | null;
  created_at: string;
}

const toRow = (id: string, p: FarmerProfile, lang: Lang) => ({
  id,
  name: p.name,
  phone: p.phone,
  country: p.country,
  district: p.district,
  crops: p.crops,
  organic_only: p.organicOnly,
  lang,
  lat: p.coords?.[0] ?? null,
  lng: p.coords?.[1] ?? null,
});

const fromRow = (r: ProfileRow): FarmerProfile => ({
  name: r.name,
  phone: r.phone,
  country: r.country,
  district: r.district,
  crops: r.crops as CropId[],
  organicOnly: r.organic_only,
  createdAt: r.created_at,
  ...(r.lat != null && r.lng != null ? { coords: [r.lat, r.lng] as [number, number] } : {}),
});

/** Create the account, save the profile and start with an empty farm. */
export async function signUp(profile: FarmerProfile, pin: string): Promise<void> {
  const store = useAppStore.getState();
  if (!supabase) {
    store.register(profile, true); // no cloud configured: this phone only
    return;
  }
  const { data, error } = await supabase.auth.signUp({ email: loginName(profile.phone), password: pin, options: { data: { name: profile.name } } });
  if (error) throw new Error(friendly(error, 'Could not create the account.'));
  if (!data.session || !data.user) throw new Error('Account created, but sign-in is blocked. Ask the EVO admin to turn off "Confirm email" in Supabase.');
  const { error: pe } = await supabase.from('profiles').upsert(toRow(data.user.id, profile, store.lang));
  if (pe) throw new Error(friendly(pe, 'Could not save your profile.'));
  store.register(profile, true);
  store.setUserId(data.user.id);
  await pushFarm(); // empty farm document
}

/** Sign in and load this farmer's profile and farm from the cloud (replacing what is on this phone). */
export async function signIn(country: string, phone: string, pin: string): Promise<void> {
  if (!supabase) throw new Error('Login is not set up on this server yet.');
  const intl = intlPhone(country, phone);
  const { data, error } = await supabase.auth.signInWithPassword({ email: loginName(intl), password: pin });
  if (error || !data.user) throw new Error(friendly(error, 'Could not sign in.'));
  await loadFarmer(data.user.id);
}

/** Pull the profile and farm data of a signed-in farmer into the app. */
export async function loadFarmer(userId: string) {
  if (!supabase) return;
  const [{ data: prof, error: pe }, { data: farm, error: fe }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('farm_data').select('data').eq('user_id', userId).maybeSingle(),
  ]);
  if (pe || fe) throw new Error(friendly(pe ?? fe, 'Could not load your farm.'));
  if (!prof) throw new Error('Your profile was not found. Please create the account again.');
  const row = prof as ProfileRow;
  useAppStore.getState().loadFarmer(userId, fromRow(row), row.lang, (farm?.data ?? {}) as Record<string, unknown>);
}

/** Save profile changes (Edit profile). */
export async function saveProfile(profile: FarmerProfile) {
  const store = useAppStore.getState();
  store.register(profile, false);
  if (!supabase || !store.userId) return;
  const { error } = await supabase.from('profiles').update(toRow(store.userId, profile, store.lang)).eq('id', store.userId);
  if (error) throw new Error(friendly(error, 'Could not save your profile.'));
}

export async function signOut() {
  if (supabase) {
    await pushFarm().catch(() => undefined); // save the latest changes first
    await supabase.auth.signOut().catch(() => undefined);
  }
  useAppStore.getState().signOut();
}

// ------------------------------------------------------------------ farm sync

/** The parts of the app that belong to the farmer and are kept in the cloud. */
export function farmDocument() {
  const s = useAppStore.getState();
  return {
    fields: s.fields,
    // photos stay on the phone; only small thumbnails are synced
    scans: s.scans.map((x) => (x.thumb && x.thumb.length > 60_000 ? { ...x, thumb: '' } : x)),
    pestScans: s.pestScans,
    tasks: s.tasks,
    expenses: s.expenses,
    harvests: s.harvests,
    chat: s.chat.map((m) => (m.image ? { ...m, image: undefined } : m)),
  };
}

export async function pushFarm() {
  const { userId } = useAppStore.getState();
  if (!supabase || !userId || !navigator.onLine) return;
  const { error } = await supabase.from('farm_data').upsert({ user_id: userId, data: farmDocument() });
  if (error) throw error;
}

/**
 * Keeps the cloud copy up to date: saves 2 seconds after any change, and again when the phone comes back online.
 * Also keeps the profile's map location in the cloud. Mounted once in AppShell.
 */
export function useCloudSync() {
  useEffect(() => {
    if (!supabase) return;
    let timer: number | undefined;
    const save = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void pushFarm().catch(() => undefined), 2000);
    };
    const keys = ['fields', 'scans', 'pestScans', 'tasks', 'expenses', 'harvests', 'chat'] as const;
    const unsub = useAppStore.subscribe((s, prev) => {
      if (keys.some((k) => s[k] !== prev[k])) save();
      // the farm location is found after registration: store it with the profile
      if (s.userId && s.profile?.coords && s.profile.coords !== prev.profile?.coords) {
        void supabase!.from('profiles').update({ lat: s.profile.coords[0], lng: s.profile.coords[1] }).eq('id', s.userId);
      }
    });
    window.addEventListener('online', save);
    // signed out elsewhere or the session expired: leave the app
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && useAppStore.getState().userId) useAppStore.getState().signOut();
    });
    return () => {
      unsub();
      window.clearTimeout(timer);
      window.removeEventListener('online', save);
      sub.subscription.unsubscribe();
    };
  }, []);
}

export { cloudEnabled };
