'use client';

import type { PlanStatus, PlanType } from '@mingo/shared';
import { Ban, Globe, Lock, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { AppShell } from '@/components/app-shell';
import { ConfirmActionModal } from '@/components/confirm-action-modal';
import { DataTable, type DataColumn } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { FilterPill, UserAvatar } from '@/components/ui-helpers';
import { useAdmin } from '@/lib/admin-context';
import type { AdminPlanRecord } from '@/lib/demo-data';

function PlansContent() {
  const { plans, cancelPlan } = useAdmin();
  const [typeFilter, setTypeFilter] = useState<'all' | PlanType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PlanStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AdminPlanRecord | null>(null);

  const filtered = useMemo(
    () =>
      plans.filter((p) => {
        if (typeFilter !== 'all' && p.type !== typeFilter) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        return true;
      }),
    [plans, typeFilter, statusFilter]
  );

  const selected = useMemo(() => plans.find((p) => p.id === selectedId) ?? null, [plans, selectedId]);

  const columns: DataColumn<AdminPlanRecord>[] = [
    {
      key: 'plan',
      label: 'Plan',
      render: (p) => (
        <div className="flex items-center gap-3.5 min-w-[260px]">
          <div className="relative w-20 h-14 rounded-xl overflow-hidden shrink-0" style={{ backgroundColor: 'var(--surface)' }}>
            <img
              src={p.imageUrl || '/demo/hangout_cafe.jpg'}
              alt={p.title}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate max-w-[280px]">{p.title}</div>
            <div className="text-xs capitalize" style={{ color: 'var(--sub)' }}>
              {p.type} · {p.category} · {p.city}
            </div>
          </div>
        </div>
      ),
      csvValue: (p) => p.title,
    },
    {
      key: 'host',
      label: 'Host',
      render: (p) => (
        <div className="flex items-center gap-2.5">
          <UserAvatar name={p.hostName} size={30} />
          <div className="text-xs">
            <div className="font-semibold">{p.hostName}</div>
            <div style={{ color: 'var(--sub)' }}>@{p.hostUsername}</div>
          </div>
        </div>
      ),
      csvValue: (p) => `${p.hostName} (@${p.hostUsername})`,
    },
    {
      key: 'visibility',
      label: 'Access',
      render: (p) => (
        <span className="inline-flex items-center gap-1 text-xs capitalize" style={{ color: 'var(--sub)' }}>
          {p.visibility === 'public' ? <Globe className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          {p.visibility}
        </span>
      ),
      csvValue: (p) => p.visibility,
    },
    {
      key: 'capacity',
      label: 'Guests',
      render: (p) => (
        <span className="text-xs font-semibold tabular-nums">
          {p.confirmedCount} / {p.capacity}
        </span>
      ),
      csvValue: (p) => `${p.confirmedCount}/${p.capacity}`,
    },
    {
      key: 'status',
      label: 'Status',
      render: (p) => <StatusBadge status={p.status} />,
      csvValue: (p) => p.status,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Plans &amp; trips</h1>
        <p className="text-sm" style={{ color: 'var(--sub)' }}>
          Review published hangouts and trips, inspect confirmed guests, and cancel unsafe plans.
        </p>
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search plan title, host, or city…"
        searchFilter={(p, q) =>
          p.title.toLowerCase().includes(q) ||
          p.hostName.toLowerCase().includes(q) ||
          p.city.toLowerCase().includes(q)
        }
        csvFilename="mingo-plans.csv"
        onRowClick={(p) => setSelectedId(p.id)}
        filtersSlot={
          <div className="flex items-center gap-1.5 flex-wrap">
            <FilterPill label="All" active={typeFilter === 'all'} onClick={() => setTypeFilter('all')} />
            <FilterPill label="Hangouts" active={typeFilter === 'hangout'} onClick={() => setTypeFilter('hangout')} />
            <FilterPill label="Trips" active={typeFilter === 'trip'} onClick={() => setTypeFilter('trip')} />
            <span className="w-px h-5 mx-1" style={{ backgroundColor: 'var(--border)' }} />
            <FilterPill label="Published" active={statusFilter === 'published'} onClick={() => setStatusFilter(statusFilter === 'published' ? 'all' : 'published')} />
            <FilterPill label="Cancelled" active={statusFilter === 'cancelled'} onClick={() => setStatusFilter(statusFilter === 'cancelled' ? 'all' : 'cancelled')} />
          </div>
        }
      />

      {selected ? (
        <div
          className="fixed inset-0 z-40 flex justify-end"
          style={{ backgroundColor: 'rgba(0,0,0,0.42)' }}
          onClick={() => setSelectedId(null)}>
          <div
            className="w-full max-w-lg h-full overflow-y-auto flex flex-col"
            style={{ backgroundColor: 'var(--elevated)', boxShadow: 'var(--shadow-drawer)' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Plan detail drawer">
            <div className="relative aspect-[16/9] shrink-0">
              <img
                src={selected.imageUrl || '/demo/hangout_cafe.jpg'}
                alt={selected.title}
                className="w-full h-full object-cover"
              />
              <span className="photo-badge absolute top-4 left-4 px-3 py-1 rounded-full text-xs font-semibold capitalize">
                {selected.type} · {selected.visibility}
              </span>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close drawer"
                className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center bg-white/90 text-[#222222] shadow-md">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 flex-1">
              <div className="space-y-1.5">
                <h2 className="text-xl font-semibold tracking-[-0.02em]">{selected.title}</h2>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <StatusBadge status={selected.status} />
                  <span className="text-xs tabular-nums" style={{ color: 'var(--sub)' }}>
                    {selected.confirmedCount} of {selected.capacity} spots filled · {selected.city}
                  </span>
                </div>
              </div>

              <div className="rounded-2xl p-4 flex items-center gap-3" style={{ backgroundColor: 'var(--surface)' }}>
                <UserAvatar name={selected.hostName} size={40} />
                <div className="text-xs">
                  <div className="font-semibold">Hosted by {selected.hostName}</div>
                  <div style={{ color: 'var(--sub)' }}>@{selected.hostUsername} · {new Date(selected.startAt).toLocaleDateString()}</div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--sub)' }}>
                  Participants ({selected.participants.length})
                </div>
                {selected.participants.map((pt) => (
                  <div
                    key={pt.userId}
                    className="rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs"
                    style={{ border: '1px solid var(--border)' }}>
                    <div className="flex items-center gap-2.5">
                      <UserAvatar name={pt.name} size={28} />
                      <span className="font-semibold">{pt.name}</span>
                    </div>
                    <StatusBadge status={pt.status} />
                  </div>
                ))}
              </div>
            </div>

            {selected.status === 'published' ? (
              <div className="sticky bottom-0 p-5" style={{ backgroundColor: 'var(--elevated)', borderTop: '1px solid var(--sep)' }}>
                <button
                  type="button"
                  onClick={() => setCancelTarget(selected)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-3 rounded-xl text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--danger)' }}>
                  <Ban className="w-4 h-4" /> Cancel violating plan
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmActionModal
        open={Boolean(cancelTarget)}
        title={cancelTarget ? `Cancel "${cancelTarget.title}"?` : ''}
        description="Cancels the plan, posts a system notice in the group chat, and notifies host and confirmed guests."
        confirmLabel="Cancel plan"
        destructive
        onClose={() => setCancelTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTarget) return { ok: false, error: 'Missing plan.' };
          return cancelPlan(cancelTarget.id, reason);
        }}
      />
    </div>
  );
}

export default function PlansPage() {
  return (
    <AppShell>
      <PlansContent />
    </AppShell>
  );
}
