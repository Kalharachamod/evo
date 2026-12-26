import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Globe, KeyRound, Loader2, Phone } from 'lucide-react';
import { AuthLayout, authInput, authLabel } from './AuthLayout';
import { useAppStore } from '@/store/useAppStore';
import { cloudEnabled, loadFarmer, signIn, validPin } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { COUNTRIES, DIAL } from '@/data/countries';

/** Sign in with phone number + 6-digit PIN. */
export function LoginPage() {
  const navigate = useNavigate();
  const signedIn = useAppStore((s) => !!s.profile);
  const [country, setCountry] = useState('Sri Lanka');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // still signed in on this phone (e.g. app data was cleared): load the farm again
  useEffect(() => {
    if (signedIn || !supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) loadFarmer(data.session.user.id).then(() => navigate('/', { replace: true })).catch(() => undefined);
    });
  }, [signedIn, navigate]);

  if (signedIn) return <Navigate to="/" replace />;
  if (!cloudEnabled) return <Navigate to="/signup" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (phone.replace(/\D/g, '').length < 7) return setError('Please enter your phone number.');
    if (!validPin(pin)) return setError('Your PIN has 6 digits.');
    setBusy(true);
    setError('');
    try {
      await signIn(country, phone, pin);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate>
        <h1 className="text-[22px] font-bold text-[#123d23]">Sign in</h1>
        <p className="mb-5 text-[13.5px] text-slate-700">Welcome back. Sign in with your phone number and PIN to see your farm on this phone.</p>

        <label className="mb-4 block">
          <span className={authLabel}><Globe size={15} /> Country</span>
          <select value={country} onChange={(e) => setCountry(e.target.value)} className={authInput}>
            {COUNTRIES.map((c) => (
              <option key={c.name} value={c.name}>{c.name} (+{DIAL[c.name]})</option>
            ))}
          </select>
        </label>

        <label className="mb-4 block">
          <span className={authLabel}><Phone size={15} /> Phone number</span>
          <div className="flex">
            <span className="grid h-11 place-items-center rounded-l-xl border border-r-0 border-slate-300 bg-slate-50 px-3 text-[14px] text-slate-700">+{DIAL[country]}</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" className={`${authInput} rounded-l-none`} placeholder="77 123 4567" />
          </div>
        </label>

        <label className="mb-2 block">
          <span className={authLabel}><KeyRound size={15} /> PIN</span>
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} type="password" inputMode="numeric" autoComplete="current-password" className={`${authInput} tracking-[0.4em]`} placeholder="••••••" />
        </label>

        {error && <p className="mt-3 rounded-lg bg-red-50 p-2.5 text-[13px] text-red-700" role="alert">{error}</p>}

        <button disabled={busy} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#11683a] text-[15px] font-semibold text-white hover:bg-[#0d5a31] disabled:opacity-70">
          {busy && <Loader2 size={18} className="animate-spin" />} Sign in
        </button>

        <p className="mt-4 text-center text-[13.5px] text-slate-700">
          New to EVO?{' '}
          <Link to="/signup" className="font-semibold text-forest-700 underline">Create an account</Link>
        </p>
        <p className="mt-3 text-center text-[12px] text-slate-500">Forgot your PIN? Ask your EVO administrator or agriculture officer to reset it.</p>
      </form>
    </AuthLayout>
  );
}
