'use client';

import { Check, CheckCircle2, Monitor, Moon, ShieldCheck, Sun, X } from 'lucide-react';

import { AppShell } from '@/components/app-shell';
import { StatusBadge } from '@/components/status-badge';
import { useAdmin, type ThemePreference } from '@/lib/admin-context';

const CAPABILITY_MATRIX = [
  { capability: 'View Analytics & Top Cities', moderator: true, admin: true },
  { capability: 'Review grouped Reports Queue (with SLA)', moderator: true, admin: true },
  { capability: 'Read ±5 context around reported messages', moderator: true, admin: true },
  { capability: 'Browse arbitrary private group chats', moderator: false, admin: false },
  { capability: 'Warn users & hide/restore/delete posts', moderator: true, admin: true },
  { capability: 'Cancel violating hangouts or trips', moderator: true, admin: true },
  { capability: 'Suspend or reinstate user accounts', moderator: false, admin: true },
  { capability: 'View immutable Audit Log & export CSV', moderator: true, admin: true },
];

function SettingsContent() {
  const { session, isDemoMode, toggleDemoMfa, themePref, setThemePref } = useAdmin();

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Security &amp; 2FA</h1>
        <p className="text-xs" style={{ color: 'var(--sub)' }}>
          Manage optional TOTP two-factor authentication, review role permissions, and set appearance.
        </p>
      </div>

      {/* Staff Account & Optional 2FA */}
      <div
        className="rounded-2xl p-6 space-y-4"
        style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-card)' }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-base font-semibold">{session?.name}</div>
            <div className="text-xs" style={{ color: 'var(--sub)' }}>
              {session?.email}
            </div>
          </div>
          {session ? <StatusBadge status={session.role} /> : null}
        </div>

        <div
          className="rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}>
          <div className="flex items-start gap-3">
            <ShieldCheck
              className="w-5 h-5 mt-0.5 shrink-0"
              style={{ color: session?.mfaEnabled ? 'var(--success)' : 'var(--sub)' }}
            />
            <div className="space-y-0.5">
              <div className="text-sm font-semibold">
                Two-Factor Authentication (TOTP) ·{' '}
                <span style={{ color: session?.mfaEnabled ? 'var(--success)' : 'var(--sub)' }}>
                  {session?.mfaEnabled ? 'Enabled' : 'Optional / Off'}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
                {isDemoMode
                  ? 'In live Supabase mode, enrolls an authenticator app via supabase.auth.mfa.enroll().'
                  : 'Use Google Authenticator, 1Password, or Apple Passwords for extra protection.'}
              </p>
            </div>
          </div>
          {isDemoMode ? (
            <button
              type="button"
              onClick={toggleDemoMfa}
              className="px-4 py-2 rounded-[10px] text-xs font-semibold"
              style={{
                backgroundColor: session?.mfaEnabled ? 'var(--elevated)' : 'var(--pill)',
                color: session?.mfaEnabled ? 'var(--text)' : 'var(--pill-text)',
                border: '1px solid var(--border-strong)',
              }}>
              {session?.mfaEnabled ? 'Disable 2FA' : 'Enable 2FA'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: 'var(--success)' }}>
              <CheckCircle2 className="w-4 h-4" /> Supabase MFA Ready
            </span>
          )}
        </div>
      </div>

      {/* Appearance */}
      <div
        className="rounded-2xl p-6 space-y-3"
        style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-card)' }}>
        <h2 className="text-base font-semibold">Appearance</h2>
        <div className="grid grid-cols-3 gap-2.5">
          {(
            [
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor },
            ] as { id: ThemePreference; label: string; icon: typeof Sun }[]
          ).map((opt) => {
            const Icon = opt.icon;
            const active = themePref === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setThemePref(opt.id)}
                className="py-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                style={{
                  backgroundColor: active ? 'var(--pill)' : 'var(--surface)',
                  color: active ? 'var(--pill-text)' : 'var(--text)',
                  border: `1px solid ${active ? 'var(--pill)' : 'var(--border)'}`,
                }}>
                <Icon className="w-4 h-4" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* RBAC Matrix */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--border)', boxShadow: 'var(--shadow-card)' }}>
        <div className="px-6 py-4" style={{ borderBottom: '1px solid var(--sep)' }}>
          <h2 className="text-base font-semibold">Role Permission Matrix</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--sub)' }}>
            Enforced both in UI and server-side PostgreSQL RLS / RPC policies. Staff role promotion is managed via SQL in v1.
          </p>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr style={{ backgroundColor: 'var(--surface)', borderBottom: '1px solid var(--sep)' }}>
              <th className="px-6 py-3 font-semibold" style={{ color: 'var(--sub)' }}>Capability</th>
              <th className="px-4 py-3 font-semibold text-center" style={{ color: 'var(--sub)' }}>Moderator</th>
              <th className="px-4 py-3 font-semibold text-center" style={{ color: 'var(--sub)' }}>Admin</th>
            </tr>
          </thead>
          <tbody>
            {CAPABILITY_MATRIX.map((row) => (
              <tr key={row.capability} style={{ borderBottom: '1px solid var(--sep)' }}>
                <td className="px-6 py-3 font-medium">{row.capability}</td>
                <td className="px-4 py-3 text-center">
                  {row.moderator ? (
                    <Check className="w-4 h-4 mx-auto" style={{ color: 'var(--success)' }} aria-label="Allowed" />
                  ) : (
                    <X className="w-4 h-4 mx-auto" style={{ color: 'var(--sub)', opacity: 0.45 }} aria-label="Denied" />
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  {row.admin ? (
                    <Check className="w-4 h-4 mx-auto" style={{ color: 'var(--success)' }} aria-label="Allowed" />
                  ) : (
                    <X className="w-4 h-4 mx-auto" style={{ color: 'var(--sub)', opacity: 0.45 }} aria-label="Denied" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <AppShell>
      <SettingsContent />
    </AppShell>
  );
}
