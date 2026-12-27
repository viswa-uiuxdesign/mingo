'use client';

import type { AccountStatus, UserRole } from '@mingo/shared';
import { AlertTriangle, Ban, CheckCircle2, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { AppShell } from '@/components/app-shell';
import { ConfirmActionModal } from '@/components/confirm-action-modal';
import { DataTable, type DataColumn } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { FilterPill, UserAvatar } from '@/components/ui-helpers';
import { useAdmin } from '@/lib/admin-context';
import type { AdminUserRecord } from '@/lib/demo-data';

type UserModal = null | { kind: 'warn' | 'suspend' | 'reinstate'; user: AdminUserRecord };

function UsersContent() {
  const { users, plans, auditLogs, session, canAct, warnUser, setUserStatus } = useAdmin();
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<UserModal>(null);

  const filtered = useMemo(
    () =>
      users.filter((u) => {
        if (statusFilter !== 'all' && u.status !== statusFilter) return false;
        if (roleFilter !== 'all' && u.role !== roleFilter) return false;
        return true;
      }),
    [users, statusFilter, roleFilter]
  );

  const selected = useMemo(() => users.find((u) => u.id === selectedId) ?? null, [users, selectedId]);
  const canSuspend = canAct('suspend_user');

  const columns: DataColumn<AdminUserRecord>[] = [
    {
      key: 'user',
      label: 'Member',
      render: (u) => (
        <div className="flex items-center gap-3 min-w-[210px]">
          <UserAvatar name={u.name} size={40} />
          <div>
            <div className="font-semibold text-sm">{u.name}</div>
            <div className="text-xs" style={{ color: 'var(--sub)' }}>
              @{u.username} · {u.city}
            </div>
          </div>
        </div>
      ),
      csvValue: (u) => `${u.name} (@${u.username})`,
    },
    {
      key: 'role',
      label: 'Role',
      render: (u) => <StatusBadge status={u.role} />,
      csvValue: (u) => u.role,
    },
    {
      key: 'status',
      label: 'Status',
      render: (u) => <StatusBadge status={u.status} />,
      csvValue: (u) => u.status,
    },
    {
      key: 'safety',
      label: 'Safety record',
      render: (u) => (
        <span
          className="text-xs font-medium tabular-nums"
          style={{ color: u.reportsAgainstCount > 0 || u.warningsCount > 0 ? 'var(--danger)' : 'var(--sub)' }}>
          {u.warningsCount === 0 && u.reportsAgainstCount === 0
            ? 'Clean'
            : `${u.warningsCount} warn · ${u.reportsAgainstCount} rep`}
        </span>
      ),
      csvValue: (u) => `${u.warningsCount} warnings / ${u.reportsAgainstCount} reports`,
    },
    {
      key: 'activity',
      label: 'Activity',
      align: 'right',
      render: (u) => (
        <span className="text-xs tabular-nums" style={{ color: 'var(--sub)' }}>
          {u.hostedPlansCount} plans · {u.postsCount} posts
        </span>
      ),
      csvValue: (u) => `${u.hostedPlansCount} plans / ${u.postsCount} posts`,
    },
  ];

  const userPlans = selected ? plans.filter((p) => p.hostId === selected.id) : [];
  const userLogs = selected ? auditLogs.filter((l) => l.targetType === 'user' && l.targetId === selected.id) : [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Users</h1>
        <p className="text-sm" style={{ color: 'var(--sub)' }}>
          Manage members, inspect safety history, and suspend or reinstate accounts (Admin only).
        </p>
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search name, @username, or city…"
        searchFilter={(u, q) =>
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.city.toLowerCase().includes(q)
        }
        csvFilename="mingo-users.csv"
        onRowClick={(u) => setSelectedId(u.id)}
        filtersSlot={
          <div className="flex items-center gap-1.5 flex-wrap">
            <FilterPill label="All" active={statusFilter === 'all' && roleFilter === 'all'} onClick={() => { setStatusFilter('all'); setRoleFilter('all'); }} />
            <FilterPill label="Active" active={statusFilter === 'active'} onClick={() => setStatusFilter(statusFilter === 'active' ? 'all' : 'active')} />
            <FilterPill label="Suspended" active={statusFilter === 'suspended'} onClick={() => setStatusFilter(statusFilter === 'suspended' ? 'all' : 'suspended')} />
            <FilterPill label="Staff" active={roleFilter === 'admin' || roleFilter === 'moderator'} onClick={() => setRoleFilter(roleFilter === 'moderator' ? 'all' : 'moderator')} />
          </div>
        }
      />

      {selected ? (
        <div
          className="fixed inset-0 z-40 flex justify-end"
          style={{ backgroundColor: 'rgba(0,0,0,0.42)' }}
          onClick={() => setSelectedId(null)}>
          <div
            className="w-full max-w-md h-full overflow-y-auto flex flex-col"
            style={{ backgroundColor: 'var(--elevated)', boxShadow: 'var(--shadow-drawer)' }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="User detail drawer">
            <div className="sticky top-0 px-6 py-5 flex items-center justify-between gap-3" style={{ backgroundColor: 'var(--elevated)', borderBottom: '1px solid var(--sep)' }}>
              <div className="flex items-center gap-3.5">
                <UserAvatar name={selected.name} size={46} />
                <div>
                  <h2 className="text-base font-semibold">{selected.name}</h2>
                  <div className="text-xs" style={{ color: 'var(--sub)' }}>
                    @{selected.username} · {selected.city}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close drawer"
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--surface)' }}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <StatusBadge status={selected.role} />
                <StatusBadge status={selected.status} />
                {!selected.onboardingCompleted ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium" style={{ backgroundColor: 'var(--surface)', color: 'var(--sub)' }}>
                    Onboarding incomplete
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-3 divide-x rounded-2xl py-4" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}>
                {[
                  ['Warnings', selected.warningsCount],
                  ['Reports', selected.reportsAgainstCount],
                  ['Plans', selected.hostedPlansCount],
                ].map(([lbl, val]) => (
                  <div key={lbl} className="text-center" style={{ borderColor: 'var(--border)' }}>
                    <div className="text-xl font-semibold tabular-nums">{val}</div>
                    <div className="text-[11px]" style={{ color: 'var(--sub)' }}>{lbl}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--sub)' }}>
                  Hosted plans ({userPlans.length})
                </div>
                {userPlans.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--sub)' }}>No plans hosted yet.</p>
                ) : (
                  userPlans.map((p) => (
                    <div key={p.id} className="rounded-2xl p-3 flex items-center gap-3" style={{ border: '1px solid var(--border)' }}>
                      <img src={p.imageUrl || '/demo/hangout_cafe.jpg'} alt={p.title} className="w-14 h-11 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0 flex-1 text-xs">
                        <div className="font-semibold truncate">{p.title}</div>
                        <div style={{ color: 'var(--sub)' }}>{p.city} · {p.type}</div>
                      </div>
                      <StatusBadge status={p.status} />
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--sub)' }}>
                  Moderation history ({userLogs.length})
                </div>
                {userLogs.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--sub)' }}>Clean record — no staff actions.</p>
                ) : (
                  userLogs.map((l) => (
                    <div key={l.id} className="rounded-2xl p-3.5 space-y-1 text-xs" style={{ backgroundColor: 'var(--surface)' }}>
                      <div className="font-semibold capitalize">{l.action.replace(/_/g, ' ')}</div>
                      <p style={{ color: 'var(--sub)' }}>{l.reason}</p>
                      <div style={{ color: 'var(--sub)' }}>
                        {l.actorName} ({l.actorRole}) · {new Date(l.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {selected.id !== session?.id ? (
              <div className="sticky bottom-0 p-5 grid grid-cols-2 gap-2.5" style={{ backgroundColor: 'var(--elevated)', borderTop: '1px solid var(--sep)' }}>
                <button
                  type="button"
                  onClick={() => setModal({ kind: 'warn', user: selected })}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold"
                  style={{ backgroundColor: 'var(--warning-surface)', color: 'var(--warning)', border: '1px solid var(--warning)' }}>
                  <AlertTriangle className="w-3.5 h-3.5" /> Warn user
                </button>
                {selected.status === 'active' ? (
                  <button
                    type="button"
                    disabled={!canSuspend}
                    title={!canSuspend ? 'Admin role required to suspend accounts' : undefined}
                    onClick={() => setModal({ kind: 'suspend', user: selected })}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
                    style={{ backgroundColor: 'var(--danger)' }}>
                    <Ban className="w-3.5 h-3.5" /> {canSuspend ? 'Suspend' : 'Admin only'}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canSuspend}
                    title={!canSuspend ? 'Admin role required to reinstate accounts' : undefined}
                    onClick={() => setModal({ kind: 'reinstate', user: selected })}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
                    style={{ backgroundColor: 'var(--success)' }}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> {canSuspend ? 'Reinstate' : 'Admin only'}
                  </button>
                )}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmActionModal
        open={Boolean(modal)}
        title={modal?.kind === 'warn' ? `Warn ${modal.user.name}?` : modal?.kind === 'suspend' ? `Suspend ${modal.user.name}?` : modal?.kind === 'reinstate' ? `Reinstate ${modal.user.name}?` : ''}
        description={modal?.kind === 'suspend' ? 'Suspends sign-in access and cancels upcoming hosted plans automatically.' : 'Sends an in-app moderation notice and records an Audit Log entry.'}
        confirmLabel={modal?.kind === 'warn' ? 'Send warning' : modal?.kind === 'suspend' ? 'Suspend account' : 'Reinstate account'}
        destructive={modal?.kind === 'suspend'}
        onClose={() => setModal(null)}
        onConfirm={async (reason) => {
          if (!modal) return { ok: false, error: 'Missing user.' };
          if (modal.kind === 'warn') return warnUser(modal.user.id, reason);
          return setUserStatus(modal.user.id, modal.kind === 'suspend' ? 'suspended' : 'active', reason);
        }}
      />
    </div>
  );
}

export default function UsersPage() {
  return (
    <AppShell>
      <UsersContent />
    </AppShell>
  );
}
