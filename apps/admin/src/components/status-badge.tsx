'use client';

import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  EyeOff,
  Flag,
  Shield,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

const ICON_MAP = {
  active: CheckCircle2,
  published: CheckCircle2,
  completed: CheckCircle2,
  actioned: CheckCircle2,
  open: Flag,
  in_review: Clock,
  pending: Clock,
  warning: AlertTriangle,
  suspended: Ban,
  cancelled: Ban,
  hidden: EyeOff,
  deleted: Trash2,
  dismissed: Shield,
  admin: ShieldCheck,
  moderator: Shield,
} as const;

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const normalized = status.toLowerCase();
  const display = label ?? normalized.replace(/_/g, ' ');
  const Icon = ICON_MAP[normalized as keyof typeof ICON_MAP] ?? Shield;

  let tone: BadgeTone = 'neutral';
  if (['active', 'published', 'completed', 'actioned'].includes(normalized)) tone = 'success';
  else if (['in_review', 'pending', 'warning', 'hidden'].includes(normalized)) tone = 'warning';
  else if (['suspended', 'cancelled', 'deleted', 'open'].includes(normalized)) tone = 'danger';
  else if (['admin'].includes(normalized)) tone = 'accent';

  const styleMap: Record<BadgeTone, { bg: string; fg: string; bd: string }> = {
    neutral: { bg: 'var(--surface)', fg: 'var(--sub)', bd: 'var(--border)' },
    success: { bg: 'var(--success-surface)', fg: 'var(--success)', bd: 'var(--success)' },
    warning: { bg: 'var(--warning-surface)', fg: 'var(--warning)', bd: 'var(--warning)' },
    danger: { bg: 'var(--danger-surface)', fg: 'var(--danger)', bd: 'var(--danger)' },
    accent: { bg: 'var(--pill)', fg: 'var(--pill-text)', bd: 'var(--pill)' },
  };

  const st = styleMap[tone];

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize whitespace-nowrap"
      style={{
        backgroundColor: st.bg,
        color: st.fg,
        border: `1px solid ${tone === 'neutral' ? st.bd : 'transparent'}`,
      }}>
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      {display}
    </span>
  );
}
