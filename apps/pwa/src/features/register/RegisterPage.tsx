import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { Check, Globe, KeyRound, Leaf, Loader2, LogOut, MapPin, Phone, Sprout, User } from 'lucide-react';
import { AuthLayout, authInput, authLabel } from './AuthLayout';
import { useAppStore } from '@/store/useAppStore';
import { cloudEnabled, intlPhone, saveProfile, signOut, signUp, validPin } from '@/lib/auth';
import { COUNTRIES, DIAL, SL_DISTRICTS } from '@/data/countries';
import { CROPS } from '@/data/crops';
import type { CropId } from '@/types';

/**
 * mode "signup": create an account (phone + PIN) and the farmer's profile.
 * mode "profile": edit the signed-in farmer's profile, or log out.
 */
export function RegisterPage({ mode }: { mode: 'signup' | 'profile' }) {
  const navigate = useNavigate();
  const profile = useAppStore((s) => s.profile);
  const editing = mode === 'profile';

  const [name, setName] = useState(profile?.name ?? '');
  const [phone, setPhone] = useState('');
  const [country, setCountry] = useState(profile?.country ?? 'Sri Lanka');
  const [district, setDistrict] = useState(profile?.district ?? '');
  const [crops, setCrops] = useState<CropId[]>(profile?.crops ?? []);
  const [organic, setOrganic] = useState(profile?.organicOnly ?? false);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (editing && !profile) return <Navigate to={cloudEnabled ? '/login' : '/signup'} replace />;
  if (!editing && profile) return <Navigate to="/" replace />;

  const digits = phone.replace(/\D/g, '');
  const errors = {
    name: name.trim().length < 2 ? 'Please enter your name.' : '',
    phone: !editing && (digits.length < 7 || digits.length > 15) ? 'Please enter a valid phone number.' : '',
    district: !district.trim() ? (country === 'Sri Lanka' ? 'Please choose your district.' : 'Please enter your district or region.') : '',
    crops: crops.length === 0 ? 'Choose at least one crop you grow.' : '',
    pin: !editing && cloudEnabled && !validPin(pin) ? 'Choose a 6-digit PIN (numbers only).' : '',
    pin2: !editing && cloudEnabled && pin !== pin2 ? 'The two PINs are not the same.' : '',
  };
  const valid = !Object.values(errors).some(Boolean);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    setError('');
    if (!valid) return;
    const next = {
      name: name.trim(),
      phone: editing ? profile!.phone : intlPhone(country, phone),
      country,
      district: district.trim(),
      crops,
      organicOnly: organic,
      createdAt: profile?.createdAt ?? new Date().toISOString(),
      // keep the found location only if the place did not change
      ...(editing && profile?.coords && profile.country === country && profile.district === district.trim() ? { coords: profile.coords } : {}),
    };
    setBusy(true);
    try {
      if (editing) {
        await saveProfile(next);
        navigate(-1);
      } else {
        await signUp(next, pin);
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const logOut = async () => {
    if (!window.confirm(cloudEnabled ? 'Log out of EVO on this phone? Your farm is saved in your account.' : 'Log out? EVO has no cloud account set up, so this removes your farm from this phone.')) return;
    await signOut();
    navigate(cloudEnabled ? '/login' : '/signup', { replace: true });
  };

  const toggleCrop = (c: CropId) => setCrops((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));
  const err = (k: keyof typeof errors) => tried && errors[k] && <p className="mt-1 text-[12.5px] text-red-600">{errors[k]}</p>;

  return (
    <AuthLayout wide>
      <form onSubmit={submit} noValidate>
        <h1 className="text-[22px] font-bold text-[#123d23]">{editing ? 'Your profile' : 'Create your EVO account'}</h1>
        <p className="mb-5 text-[13.5px] text-slate-700">
          {editing ? 'Changes apply to new advice.' : 'Tell EVO about you and your farm. Your country decides which organic and pesticide rules EVO follows.'}
        </p>

        <label className="mb-4 block">
          <span className={authLabel}><User size={15} /> Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={authInput} placeholder="e.g. Kalhara Chamod" />
          {err('name')}
        </label>

        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={authLabel}><Globe size={15} /> Country</span>
            <select
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setDistrict('');
              }}
              className={authInput}
            >
              {COUNTRIES.map((c) => (
                <option key={c.name} value={c.name}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={authLabel}><MapPin size={15} /> {country === 'Sri Lanka' ? 'District' : 'District / region'}</span>
            {country === 'Sri Lanka' ? (
              <select value={district} onChange={(e) => setDistrict(e.target.value)} className={authInput}>
                <option value="">Choose…</option>
                {SL_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            ) : (
              <input value={district} onChange={(e) => setDistrict(e.target.value)} className={authInput} placeholder="e.g. Nashik" />
            )}
            {err('district')}
          </label>
        </div>

        <label className="mb-4 block">
          <span className={authLabel}><Phone size={15} /> Phone number {!editing && cloudEnabled && <span className="font-normal text-slate-500">(you sign in with it)</span>}</span>
          {editing ? (
            <p className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 text-[14.5px] text-slate-700">+{profile!.phone}</p>
          ) : (
            <div className="flex">
              <span className="grid h-11 place-items-center rounded-l-xl border border-r-0 border-slate-300 bg-slate-50 px-3 text-[14px] text-slate-700">+{DIAL[country]}</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" className={`${authInput} rounded-l-none`} placeholder="77 123 4567" />
            </div>
          )}
          {err('phone')}
        </label>

        {!editing && cloudEnabled && (
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={authLabel}><KeyRound size={15} /> Choose a 6-digit PIN</span>
              <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} type="password" inputMode="numeric" autoComplete="new-password" className={`${authInput} tracking-[0.4em]`} placeholder="••••••" />
              {err('pin')}
            </label>
            <label className="block">
              <span className={authLabel}><KeyRound size={15} /> Enter the PIN again</span>
              <input value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, '').slice(0, 6))} type="password" inputMode="numeric" autoComplete="new-password" className={`${authInput} tracking-[0.4em]`} placeholder="••••••" />
              {err('pin2')}
            </label>
          </div>
        )}

        <fieldset className="mb-4">
          <legend className={authLabel}><Sprout size={15} /> Crops you grow</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CROPS) as CropId[]).map((c) => {
              const on = crops.includes(c);
              return (
                <button key={c} type="button" aria-pressed={on} onClick={() => toggleCrop(c)} className={clsx('flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13.5px] font-medium', on ? 'border-forest-600 bg-forest-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')}>
                  {on && <Check size={14} strokeWidth={3} />} {CROPS[c].emoji} {CROPS[c].name}
                </button>
              );
            })}
          </div>
          {err('crops')}
        </fieldset>

        <fieldset className="mb-6">
          <legend className={authLabel}><Leaf size={15} /> How do you farm?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { v: false, t: 'Normal (IPM)', d: 'Organic first; registered pesticides only when really needed.' },
              { v: true, t: 'Organic only', d: 'Never show chemical sprays. Only treatments allowed for organic farms.' },
            ].map((o) => (
              <label key={o.t} className={clsx('cursor-pointer rounded-xl border p-3', organic === o.v ? 'border-forest-600 bg-forest-50' : 'border-slate-300')}>
                <span className="flex items-center gap-2 text-[14px] font-semibold text-slate-900">
                  <input type="radio" name="farming" checked={organic === o.v} onChange={() => setOrganic(o.v)} className="accent-forest-600" /> {o.t}
                </span>
                <span className="mt-0.5 block text-[12.5px] text-slate-600">{o.d}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && <p className="mb-3 rounded-lg bg-red-50 p-2.5 text-[13px] text-red-700" role="alert">{error}</p>}

        <button disabled={busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#11683a] text-[15px] font-semibold text-white hover:bg-[#0d5a31] disabled:opacity-70">
          {busy && <Loader2 size={18} className="animate-spin" />} {editing ? 'Save changes' : 'Create account'}
        </button>

        {editing ? (
          <button type="button" onClick={logOut} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-white text-[14px] font-semibold text-red-600 hover:bg-red-50">
            <LogOut size={16} /> Log out
          </button>
        ) : (
          cloudEnabled && (
            <p className="mt-4 text-center text-[13.5px] text-slate-700">
              Already have an account?{' '}
              <Link to="/login" className="font-semibold text-forest-700 underline">Sign in</Link>
            </p>
          )
        )}
        <p className="mt-3 text-center text-[12px] text-slate-500">
          {cloudEnabled
            ? 'Your farm is saved in your EVO account, so you can sign in on any phone. Your phone number is never sent to the AI.'
            : 'Cloud accounts are not set up on this server, so your farm is saved on this phone only.'}
        </p>
      </form>
    </AuthLayout>
  );
}
