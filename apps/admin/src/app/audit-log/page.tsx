'use client';

import type { ReportTargetType } from '@mingo/shared';
import { Lock } from 'lucide-react';
import { useMemo, useState } from 'react';

import { AppShell } from '@/components/app-shell';
import { DataTable, type DataColumn } from '@/components/data-table';
import { StatusBadge } from '@/components/status-badge';
import { FilterPill, UserAvatar } from '@/components/ui-helpers';
import { useAdmin } from '@/lib/admin-context';
import type { AdminAuditLogRecord } from '@/lib/demo-data';

function AuditLogContent() {
  const { auditLogs } = useAdmin();
  const [targetFilter, setTargetFilter] = useState<'all' | ReportTargetType>('all');

  const filtered = useMemo(
    () => auditLogs.filter((l) => (targetFilter === 'all' ? true : l.targetType === targetFilter)),
    [auditLogs, targetFilter]
  );

  const columns: DataColumn<AdminAuditLogRecord>[] = [
    {
      key: 'actor',
      label: 'Staff',
      render: (l) => (
        <div className="flex items-center gap-3 min-w-[180px]">
          <UserAvatar name={l.actorName} size={34} />
          <div>
            <div className="text-sm font-semibold">{l.actorName}</div>
            <div className="text-xs capitalize" style={{ color: 'var(--sub)' }}>
              {l.actorRole}
            </div>
          </div>
        </div>
      ),
      csvValue: (l) => `${l.actorName} (${l.actorRole})`,
    },
    {
      key: 'action',
      label: 'Action',
      render: (l) => (
        <span className="text-xs font-semibold capitalize">
          {l.action.replace(/_/g, ' ')}
          {typeof l.cancelledPlans === 'number' && l.cancelledPlans > 0
            ? ` (+${l.cancelledPlans} plan${l.cancelledPlans === 1 ? '' : 's'} cancelled)`
            : ''}
        </span>
      ),
      csvValue: (l) => l.action,
    },
    {
      key: 'target',
      label: 'Target',
      render: (l) => (
        <span className="text-xs" style={{ color: 'var(--sub)' }}>
          <span className="capitalize">{l.targetType}</span> · <code className="text-[11px]">{l.targetId}</code>
        </span>
      ),
      csvValue: (l) => `${l.targetType}:${l.targetId}`,
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (l) => <p className="text-xs max-w-md leading-relaxed">{l.reason}</p>,
      csvValue: (l) => l.reason,
    },
    {
      key: 'when',
      label: 'When',
      align: 'right',
      render: (l) => (
        <span className="text-xs tabular-nums whitespace-nowrap" style={{ color: 'var(--sub)' }}>
          {new Date(l.createdAt).toLocaleDateString()}
        </span>
      ),
      csvValue: (l) => l.createdAt,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Audit log</h1>
          <p className="text-sm" style={{ color: 'var(--sub)' }}>
            Append-only history of every moderation and enforcement decision.
          </p>
        </div>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--sub)' }}>
          <Lock className="w-3.5 h-3.5" /> Immutable (RLS enforced)
        </span>
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search staff, action, or reason…"
        searchFilter={(l, q) =>
          l.actorName.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.reason.toLowerCase().includes(q) ||
          l.targetId.toLowerCase().includes(q)
        }
        csvFilename="mingo-audit-log.csv"
        filtersSlot={
          <div className="flex items-center gap-1.5 flex-wrap">
            {(['all', 'user', 'post', 'plan', 'message'] as const).map((t) => (
              <FilterPill
                key={t}
                label={t === 'all' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1) + 's'}
                active={targetFilter === t}
                onClick={() => setTargetFilter(t)}
              />
            ))}
          </div>
        }
      />

      {/* Quick legend kept subtle */}
      <div className="pt-2 flex items-center gap-2 text-xs" style={{ color: 'var(--sub)' }}>
        <StatusBadge status="admin" label="Admin" />
        <span>can suspend/reinstate accounts.</span>
        <StatusBadge status="moderator" label="Moderator" />
        <span>handles reports, warnings &amp; content takedowns.</span>
      </div>
    </div>
  );
}

export default function AuditLogPage() {
  return (
    <AppShell>
      <AuditLogContent />
    </AppShell>
  );
}
