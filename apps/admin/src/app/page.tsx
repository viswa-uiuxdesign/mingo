'use client';

import {
  ANALYTICS_WINDOWS,
  groupReportsByTarget,
  type AnalyticsWindow,
} from '@mingo/shared';
import {
  ArrowRight,
  Download,
  MapPin,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { AppShell } from '@/components/app-shell';
import { KpiCard } from '@/components/kpi-card';
import { SlaBadge } from '@/components/sla-badge';
import { useAdmin } from '@/lib/admin-context';
import { exportRowsToCsv } from '@/lib/csv';
import type { AdminAnalyticsSummary } from '@/lib/demo-data';

function AnalyticsContent() {
  const { session, getAnalytics, reports, posts, plans, resolvedTheme } = useAdmin();
  const [windowDays, setWindowDays] = useState<AnalyticsWindow>(30);
  const [summary, setSummary] = useState<AdminAnalyticsSummary | null>(null);

  useEffect(() => {
    let active = true;
    getAnalytics(windowDays).then((res) => {
      if (active) setSummary(res);
    });
    return () => {
      active = false;
    };
  }, [getAnalytics, windowDays]);

  const urgentGroups = useMemo(() => {
    return groupReportsByTarget(
      reports.filter((r) => r.status === 'open' || r.status === 'in_review')
    ).slice(0, 3);
  }, [reports]);

  const firstName = (session?.name || 'there').split(' ')[0];

  const getThumbForTarget = (type: string, id: string) => {
    if (type === 'post') return posts.find((p) => p.id === id)?.imageUrl || '/demo/hangout_cafe.jpg';
    if (type === 'plan') return plans.find((p) => p.id === id)?.imageUrl || '/demo/trip_hills.jpg';
    if (type === 'message') return '/demo/marine_run.jpg';
    return '/demo/rooftop_music.jpg';
  };

  const getLabelForTarget = (type: string, id: string) => {
    if (type === 'post') return posts.find((p) => p.id === id)?.caption.slice(0, 54) + '…' || 'Reported post';
    if (type === 'plan') return plans.find((p) => p.id === id)?.title || 'Reported plan';
    if (type === 'message') return 'Flagged message in Marine Drive group chat';
    return 'Reported member account';
  };

  const handleExportCities = () => {
    if (!summary) return;
    exportRowsToCsv(
      `mingo-top-cities-${windowDays}d.csv`,
      [
        { key: 'city', label: 'City' },
        { key: 'users', label: 'Active Users' },
        { key: 'plans', label: 'Plans Created' },
      ],
      summary.topCities.map((c) => ({ ...c }))
    );
  };

  const strokeMain = resolvedTheme === 'dark' ? '#FF4F72' : '#E00B41';
  const strokePlans = resolvedTheme === 'dark' ? '#F7F7F7' : '#222222';
  const gridColor = resolvedTheme === 'dark' ? '#2A2A2E' : '#EBEBEB';
  const tickColor = resolvedTheme === 'dark' ? '#A8A8AD' : '#6A6A6A';

  return (
    <div className="space-y-10">
      {/* Airbnb Host Welcome Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[32px] font-semibold tracking-[-0.03em] leading-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-[15px]" style={{ color: 'var(--sub)' }}>
            Here’s what needs your attention across MinGo today.
          </p>
        </div>

        <div
          className="inline-flex rounded-full p-1"
          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}
          role="group"
          aria-label="Analytics time window">
          {ANALYTICS_WINDOWS.map((d) => {
            const active = windowDays === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => setWindowDays(d)}
                className="px-4 py-1.5 rounded-full text-xs font-semibold transition-all tabular-nums"
                style={{
                  backgroundColor: active ? 'var(--elevated)' : 'transparent',
                  color: active ? 'var(--text)' : 'var(--sub)',
                  boxShadow: active ? 'var(--shadow-sm)' : 'none',
                }}>
                {d} days
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Hairline Metric Strip (no generic boxed icons) */}
      <section
        className="grid grid-cols-2 lg:grid-cols-4 gap-y-6 lg:gap-y-0 lg:divide-x rounded-3xl p-6 lg:p-8"
        style={{
          backgroundColor: 'var(--elevated)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-card)',
        }}>
        <div className="pr-4 lg:pr-8">
          <KpiCard
            label="Total users"
            value={summary ? summary.totalUsers.toLocaleString() : '—'}
            delta={windowDays === 7 ? '+4.1%' : windowDays === 30 ? '+14.8%' : '+38.2%'}
            deltaTone="positive"
            hint={summary ? `${summary.activeUsers.toLocaleString()} active in ${windowDays}d` : ''}
          />
        </div>
        <div className="lg:px-8" style={{ borderColor: 'var(--sep)' }}>
          <KpiCard
            label="Onboarding rate"
            value={summary ? `${summary.onboardingRate}%` : '—'}
            delta="+2.3 pts"
            deltaTone="positive"
            hint="Picked ≥3 interests"
          />
        </div>
        <div className="pr-4 lg:px-8" style={{ borderColor: 'var(--sep)' }}>
          <KpiCard
            label="Plans created"
            value={summary ? summary.plansCreated.toLocaleString() : '—'}
            delta={summary ? `${summary.joinRate}% joined` : ''}
            deltaTone="neutral"
            hint="Hangouts & trips published"
          />
        </div>
        <div className="lg:pl-8" style={{ borderColor: 'var(--sep)' }}>
          <KpiCard
            label="Open reports"
            value={summary ? summary.openReports : '—'}
            delta={summary ? `${summary.reportsPer100Plans}/100 plans` : ''}
            deltaTone={summary && summary.openReports > 0 ? 'danger' : 'positive'}
            hint="Grouped by reported target"
          />
        </div>
      </section>

      {/* Needs Attention — Real Photography Action Cards */}
      {urgentGroups.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[20px] font-semibold tracking-[-0.02em]">Needs your review</h2>
              <p className="text-xs" style={{ color: 'var(--sub)' }}>
                Highest-priority flagged items sorted by SLA urgency
              </p>
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-1 text-sm font-semibold underline underline-offset-4 hover:opacity-75">
              Open queue <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {urgentGroups.map((g) => (
              <Link
                key={g.key}
                href={`/reports?target=${encodeURIComponent(g.key)}`}
                className="group flex flex-col gap-3">
                <div className="relative rounded-2xl overflow-hidden aspect-[4/3]" style={{ backgroundColor: 'var(--surface)' }}>
                  <img
                    src={getThumbForTarget(g.targetType, g.targetId)}
                    alt={`${g.targetType} preview`}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="photo-badge absolute top-3 left-3 px-3 py-1 rounded-full text-[11px] font-semibold capitalize">
                    {g.targetType} · {g.reportCount} report{g.reportCount === 1 ? '' : 's'}
                  </span>
                  <div className="absolute top-3 right-3">
                    <SlaBadge slaStatus={g.slaStatus} oldestCreatedAt={g.oldestCreatedAt} />
                  </div>
                </div>
                <div className="space-y-0.5 px-0.5">
                  <div className="text-[15px] font-semibold truncate">{getLabelForTarget(g.targetType, g.targetId)}</div>
                  <div className="text-xs capitalize" style={{ color: 'var(--sub)' }}>
                    {Object.keys(g.reasons).map((r) => r.replace(/_/g, ' ')).join(', ')}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Activity Chart & Cities */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div
          className="xl:col-span-2 rounded-3xl p-6 space-y-5"
          style={{
            backgroundColor: 'var(--elevated)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-card)',
          }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.015em]">Growth &amp; planning activity</h2>
              <p className="text-xs" style={{ color: 'var(--sub)' }}>
                Daily signups vs. published plans over the last {windowDays} days
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: strokeMain }} />
                Signups
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: strokePlans }} />
                Plans
              </span>
            </div>
          </div>

          <div className="h-[290px] w-full">
            {summary ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.series} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="signupsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={strokeMain} stopOpacity={0.2} />
                      <stop offset="95%" stopColor={strokeMain} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="plansGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={strokePlans} stopOpacity={0.12} />
                      <stop offset="95%" stopColor={strokePlans} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={18} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: resolvedTheme === 'dark' ? '#1F1F22' : '#FFFFFF',
                      borderColor: resolvedTheme === 'dark' ? '#303035' : '#E2E2E2',
                      borderRadius: 14,
                      fontSize: 12,
                      boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                      color: resolvedTheme === 'dark' ? '#F7F7F7' : '#222222',
                    }}
                  />
                  <Area type="monotone" dataKey="signups" stroke={strokeMain} strokeWidth={2.4} fill="url(#signupsGrad)" name="Signups" />
                  <Area type="monotone" dataKey="plans" stroke={strokePlans} strokeWidth={2} fill="url(#plansGrad)" name="Plans" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs" style={{ color: 'var(--sub)' }}>
                Loading chart…
              </div>
            )}
          </div>
        </div>

        {/* Top Cities */}
        <div
          className="rounded-3xl p-6 flex flex-col gap-4"
          style={{
            backgroundColor: 'var(--elevated)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-card)',
          }}>
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold tracking-[-0.015em]">Top cities</h2>
              <p className="text-xs" style={{ color: 'var(--sub)' }}>
                Active communities worldwide
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCities}
              className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold hover:opacity-80"
              style={{ border: '1px solid var(--border-strong)' }}>
              <Download className="w-3.5 h-3.5" />
              CSV
            </button>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--sep)' }}>
            {(summary?.topCities ?? []).slice(0, 6).map((c, idx) => {
              const maxUsers = summary?.topCities[0]?.users || 1;
              const pct = Math.max(8, Math.round((c.users / maxUsers) * 100));
              return (
                <div key={c.city} className="py-3 space-y-2" style={{ borderColor: 'var(--sep)' }}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 font-semibold">
                      <span className="text-xs tabular-nums w-4" style={{ color: 'var(--sub)' }}>
                        {idx + 1}
                      </span>
                      {c.city}
                    </span>
                    <span className="text-xs tabular-nums" style={{ color: 'var(--sub)' }}>
                      {c.users} · {c.plans} plans
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--muted)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: idx === 0 ? 'var(--accent)' : 'var(--text)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-auto pt-2 flex items-center gap-1.5 text-xs" style={{ color: 'var(--sub)' }}>
            <MapPin className="w-3.5 h-3.5" />
            <span>Global city discovery enabled — no restrictions.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <AppShell>
      <AnalyticsContent />
    </AppShell>
  );
}
