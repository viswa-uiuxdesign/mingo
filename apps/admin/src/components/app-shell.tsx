'use client';

import {
  Bell,
  LogOut,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { useAdmin } from '@/lib/admin-context';

const NAV_ITEMS = [
  { href: '/', label: 'Overview' },
  { href: '/reports', label: 'Reports', badgeKey: 'reports' as const },
  { href: '/users', label: 'Users' },
  { href: '/plans', label: 'Plans' },
  { href: '/posts', label: 'Posts' },
  { href: '/audit-log', label: 'Audit log' },
  { href: '/settings', label: 'Security' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    session,
    isDemoMode,
    openReportCount,
    resolvedTheme,
    setThemePref,
    switchDemoRole,
    resetDemoData,
    signOut,
    toast,
    dismissToast,
  } = useAdmin();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !session && pathname !== '/login') {
      router.replace('/login');
    }
  }, [hydrated, session, pathname, router]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen]);

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg)' }}>
        <div className="text-sm font-medium" style={{ color: 'var(--sub)' }}>
          Loading MinGo Studio…
        </div>
      </div>
    );
  }

  if (!session) return null;

  const initials = session.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--bg)' }}>
      {/* Airbnb Hosting-style sticky glass top navbar */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md"
        style={{
          backgroundColor: 'var(--glass-bg)',
          borderBottom: '1px solid var(--sep)',
        }}>
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 h-[72px] flex items-center justify-between gap-4">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span
              className="w-8 h-8 rounded-[10px] flex items-center justify-center text-white font-bold text-sm shadow-sm"
              style={{ backgroundColor: 'var(--accent)' }}>
              M
            </span>
            <span className="flex items-baseline gap-1.5">
              <span className="text-[17px] font-bold tracking-[-0.03em]" style={{ color: 'var(--text)' }}>
                mingo
              </span>
              <span
                className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md hidden sm:inline"
                style={{ backgroundColor: 'var(--surface)', color: 'var(--sub)' }}>
                Admin
              </span>
            </span>
          </Link>

          {/* Center editorial underline tabs (desktop) */}
          <nav className="hidden lg:flex items-center h-full gap-1" aria-label="Admin navigation">
            {NAV_ITEMS.map((item) => {
              const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="relative h-full px-3.5 inline-flex items-center gap-1.5 text-[14px] transition-colors whitespace-nowrap"
                  style={{
                    color: active ? 'var(--text)' : 'var(--sub)',
                    fontWeight: active ? 600 : 500,
                  }}>
                  {item.label}
                  {item.badgeKey === 'reports' && openReportCount > 0 ? (
                    <span
                      className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center tabular-nums"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: '#FFFFFF',
                      }}>
                      {openReportCount}
                    </span>
                  ) : null}
                  {active ? (
                    <span
                      className="absolute left-3 right-3 bottom-0 h-[2.5px] rounded-t-full"
                      style={{ backgroundColor: 'var(--text)' }}
                    />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2 shrink-0">
            {isDemoMode ? (
              <div
                className="hidden sm:inline-flex items-center rounded-full p-0.5"
                style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
                role="group"
                aria-label="Preview role">
                {(['admin', 'moderator'] as const).map((r) => {
                  const active = session.role === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => switchDemoRole(r)}
                      className="px-3 py-1 rounded-full text-[11px] font-semibold capitalize transition-all"
                      style={{
                        backgroundColor: active ? 'var(--elevated)' : 'transparent',
                        color: active ? 'var(--text)' : 'var(--sub)',
                        boxShadow: active ? 'var(--shadow-sm)' : 'none',
                      }}>
                      {r}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setThemePref(resolvedTheme === 'dark' ? 'light' : 'dark')}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-opacity hover:opacity-80"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}>
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <Link
              href="/reports"
              aria-label="Open moderation queue"
              className="relative w-9 h-9 rounded-full flex items-center justify-center transition-opacity hover:opacity-80"
              style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text)' }}>
              <Bell className="w-4 h-4" />
              {openReportCount > 0 ? (
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2"
                  style={{ backgroundColor: 'var(--accent)', '--tw-ring-color': 'var(--elevated)' } as React.CSSProperties}
                />
              ) : null}
            </Link>

            {/* Profile menu pill */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Staff account menu"
                className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full transition-shadow hover:shadow-md"
                style={{
                  backgroundColor: 'var(--elevated)',
                  border: '1px solid var(--border)',
                  boxShadow: 'var(--shadow-sm)',
                }}>
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--pill)', color: 'var(--pill-text)' }}>
                  {initials}
                </span>
                <span className="text-xs font-semibold hidden md:inline capitalize">{session.role}</span>
              </button>

              {menuOpen ? (
                <div
                  className="absolute right-0 mt-2 w-64 rounded-2xl p-2 z-50"
                  style={{
                    backgroundColor: 'var(--elevated)',
                    border: '1px solid var(--border)',
                    boxShadow: 'var(--shadow-card)',
                  }}>
                  <div className="px-3 py-2.5 mb-1" style={{ borderBottom: '1px solid var(--sep)' }}>
                    <div className="text-sm font-semibold truncate">{session.name}</div>
                    <div className="text-xs truncate" style={{ color: 'var(--sub)' }}>
                      <span className="capitalize">{session.role}</span> · {session.email}
                    </div>
                  </div>
                  {isDemoMode ? (
                    <>
                      <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--sub)' }}>
                        Demo Mode Role
                      </div>
                      <div className="grid grid-cols-2 gap-1 px-2 pb-2">
                        {(['admin', 'moderator'] as const).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => {
                              switchDemoRole(r);
                              setMenuOpen(false);
                            }}
                            className="py-1.5 rounded-lg text-xs font-semibold capitalize"
                            style={{
                              backgroundColor: session.role === r ? 'var(--pill)' : 'var(--surface)',
                              color: session.role === r ? 'var(--pill-text)' : 'var(--text)',
                            }}>
                            {r}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          resetDemoData();
                          setMenuOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center gap-2 hover:opacity-80"
                        style={{ color: 'var(--text)' }}>
                        <RotateCcw className="w-3.5 h-3.5" /> Reset sample data
                      </button>
                    </>
                  ) : null}
                  <Link
                    href="/settings"
                    onClick={() => setMenuOpen(false)}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center gap-2 hover:opacity-80"
                    style={{ color: 'var(--text)' }}>
                    <ShieldCheck className="w-3.5 h-3.5" /> Security &amp; 2FA
                  </Link>
                  <div className="my-1" style={{ borderTop: '1px solid var(--sep)' }} />
                  <button
                    type="button"
                    onClick={signOut}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center gap-2 hover:opacity-80"
                    style={{ color: 'var(--danger)' }}>
                    <LogOut className="w-3.5 h-3.5" /> Sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Mobile / tablet horizontal underline nav */}
        <nav
          className="lg:hidden flex items-center gap-5 px-4 sm:px-6 overflow-x-auto no-scrollbar whitespace-nowrap"
          style={{ borderTop: '1px solid var(--sep)' }}
          aria-label="Mobile admin navigation">
          {NAV_ITEMS.map((item) => {
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="relative py-3 text-xs inline-flex items-center gap-1.5"
                style={{
                  color: active ? 'var(--text)' : 'var(--sub)',
                  fontWeight: active ? 600 : 500,
                }}>
                {item.label}
                {item.badgeKey === 'reports' && openReportCount > 0 ? (
                  <span
                    className="min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold inline-flex items-center justify-center"
                    style={{ backgroundColor: 'var(--accent)', color: '#FFFFFF' }}>
                    {openReportCount}
                  </span>
                ) : null}
                {active ? (
                  <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full" style={{ backgroundColor: 'var(--text)' }} />
                ) : null}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-8">
        {children}
      </main>

      {toast ? (
        <button
          type="button"
          onClick={dismissToast}
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full px-5 py-2.5 text-xs font-semibold shadow-xl whitespace-nowrap"
          style={{ backgroundColor: 'var(--pill)', color: 'var(--pill-text)' }}>
          {toast}
        </button>
      ) : null}
    </div>
  );
}
