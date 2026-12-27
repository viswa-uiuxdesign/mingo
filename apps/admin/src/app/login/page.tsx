'use client';

import { AlertTriangle, Lock, Mail, Moon, ShieldCheck, Sun } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { useAdmin } from '@/lib/admin-context';

export default function LoginPage() {
  const router = useRouter();
  const {
    hydrated,
    session,
    isDemoMode,
    authError,
    resolvedTheme,
    setThemePref,
    sendEmailOtp,
    verifyEmailOtp,
    signInWithGoogle,
    enterDemoMode,
  } = useAdmin();

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'email' | 'otp'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hydrated && session) router.replace('/');
  }, [hydrated, session, router]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await sendEmailOtp(email);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not send code.');
      return;
    }
    setStep('otp');
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await verifyEmailOtp(email, otp);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Invalid code.');
      return;
    }
    router.replace('/');
  };

  const displayError = error || authError;

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2" style={{ backgroundColor: 'var(--bg)' }}>
      {/* Editorial Photo Side */}
      <div className="hidden lg:block relative overflow-hidden">
        <img
          src="/demo/trip_hills.jpg"
          alt="MinGo community trip"
          className="w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 flex flex-col justify-between p-12 text-white"
          style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.25) 0%, rgba(0,0,0,0.68) 100%)' }}>
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-base" style={{ backgroundColor: '#E00B41' }}>
              M
            </span>
            <span className="text-xl font-bold tracking-[-0.03em]">mingo</span>
          </div>
          <div className="space-y-2 max-w-md">
            <h2 className="text-3xl font-semibold tracking-[-0.03em] leading-tight">
              Keep every hangout &amp; trip welcoming.
            </h2>
            <p className="text-sm text-white/85 leading-relaxed">
              Review flagged content with privacy-first message windows, manage safety enforcement, and track global city growth.
            </p>
          </div>
        </div>
      </div>

      {/* Sign-In Form Side */}
      <div className="flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <div className="lg:hidden flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-bold text-sm" style={{ backgroundColor: 'var(--accent)' }}>
              M
            </span>
            <span className="text-lg font-bold tracking-[-0.03em]">mingo</span>
          </div>
          <button
            type="button"
            onClick={() => setThemePref(resolvedTheme === 'dark' ? 'light' : 'dark')}
            aria-label="Toggle color theme"
            className="ml-auto w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}>
            {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full max-w-sm mx-auto space-y-6 py-10">
          <div className="space-y-1.5">
            <h1 className="text-[28px] font-semibold tracking-[-0.03em]">Staff sign in</h1>
            <p className="text-sm" style={{ color: 'var(--sub)' }}>
              Restricted to verified Admin and Moderator accounts.
            </p>
          </div>

          {displayError ? (
            <div role="alert" className="rounded-xl px-3.5 py-2.5 flex items-start gap-2 text-xs font-medium" style={{ backgroundColor: 'var(--danger-surface)', color: 'var(--danger)' }}>
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayError}</span>
            </div>
          ) : null}

          {step === 'email' ? (
            <form onSubmit={handleSendOtp} className="space-y-3">
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--sub)' }} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@mingo.app"
                  className="w-full rounded-xl pl-10 pr-4 py-3 text-sm outline-none"
                  style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--border-strong)', color: 'var(--text)' }}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-xl text-sm font-semibold text-white"
                style={{ backgroundColor: 'var(--accent)' }}>
                {busy ? 'Sending code…' : 'Continue with Email OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <input
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full rounded-xl px-4 py-3 text-center text-lg tracking-[0.4em] font-semibold outline-none tabular-nums"
                style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--border-strong)', color: 'var(--text)' }}
              />
              <button type="submit" disabled={busy || otp.length !== 6} className="w-full py-3 rounded-xl text-sm font-semibold text-white disabled:opacity-50" style={{ backgroundColor: 'var(--accent)' }}>
                {busy ? 'Verifying…' : 'Verify & sign in'}
              </button>
              <button type="button" onClick={() => setStep('email')} className="w-full py-1.5 text-xs font-medium" style={{ color: 'var(--sub)' }}>
                Use another email
              </button>
            </form>
          )}

          <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--sub)' }}>
            <div className="flex-1 h-px" style={{ backgroundColor: 'var(--sep)' }} />
            <span>or</span>
            <div className="flex-1 h-px" style={{ backgroundColor: 'var(--sep)' }} />
          </div>

          <button
            type="button"
            onClick={async () => {
              const res = await signInWithGoogle();
              if (!res.ok) setError(res.error ?? 'Google sign-in failed.');
            }}
            className="w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
            style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--text)', color: 'var(--text)' }}>
            <Lock className="w-4 h-4" /> Continue with Google
          </button>

          {isDemoMode ? (
            <div className="rounded-2xl p-4 space-y-2.5" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}>
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <ShieldCheck className="w-4 h-4" style={{ color: 'var(--tint)' }} />
                Explore offline demo
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { enterDemoMode('admin'); router.replace('/'); }}
                  className="py-2 rounded-xl text-xs font-semibold"
                  style={{ backgroundColor: 'var(--pill)', color: 'var(--pill-text)' }}>
                  Enter as Admin
                </button>
                <button
                  type="button"
                  onClick={() => { enterDemoMode('moderator'); router.replace('/'); }}
                  className="py-2 rounded-xl text-xs font-semibold"
                  style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--border-strong)', color: 'var(--text)' }}>
                  Enter as Moderator
                </button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="text-xs text-center lg:text-left" style={{ color: 'var(--sub)' }}>
          MinGo · Discover. Connect. Plan.
        </div>
      </div>
    </div>
  );
}
