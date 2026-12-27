'use client';

import type { SlaStatus } from '@mingo/shared';
import { getReportAgeHours } from '@mingo/shared';
import { AlertOctagon, CheckCircle2, Clock } from 'lucide-react';

export function SlaBadge({
  slaStatus,
  oldestCreatedAt,
}: {
  slaStatus: SlaStatus;
  oldestCreatedAt: string;
}) {
  const hours = Math.round(getReportAgeHours(oldestCreatedAt));

  if (slaStatus === 'overdue') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap tabular-nums"
        style={{ backgroundColor: 'var(--danger-surface)', color: 'var(--danger)' }}>
        <AlertOctagon className="w-3 h-3 shrink-0" aria-hidden="true" />
        Overdue · {hours}h
      </span>
    );
  }

  if (slaStatus === 'warning') {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap tabular-nums"
        style={{ backgroundColor: 'var(--warning-surface)', color: 'var(--warning)' }}>
        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
        SLA · {hours}h
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap tabular-nums"
      style={{ backgroundColor: 'var(--surface)', color: 'var(--sub)' }}>
      <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
      {hours < 1 ? '<1h' : `${hours}h`}
    </span>
  );
}
