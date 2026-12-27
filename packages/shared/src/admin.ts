import { z } from 'zod';

import {
  ANALYTICS_WINDOWS,
  REPORT_SLA_OVERDUE_HOURS,
  REPORT_SLA_WARNING_HOURS,
} from './constants.ts';
import type { ReportStatus, ReportTargetType, UserRole } from './types.ts';

export type SlaStatus = 'normal' | 'warning' | 'overdue';

export type AdminAction =
  | 'resolve_report'
  | 'warn_user'
  | 'hide_post'
  | 'restore_post'
  | 'delete_post'
  | 'cancel_plan'
  | 'suspend_user'
  | 'reinstate_user';

const ADMIN_ONLY_ACTIONS = new Set<AdminAction>([
  'suspend_user',
  'reinstate_user',
]);

export const moderationActionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, 'Reason must be at least 3 characters.')
    .max(500, 'Reason must be 500 characters or fewer.'),
});

export const analyticsWindowSchema = z.union([
  z.literal(ANALYTICS_WINDOWS[0]),
  z.literal(ANALYTICS_WINDOWS[1]),
  z.literal(ANALYTICS_WINDOWS[2]),
]);

export function canPerformAdminAction(role: UserRole, action: AdminAction): boolean {
  if (role === 'member') return false;
  if (role === 'admin') return true;
  // Moderator can handle reports, warnings, and content takedowns — not account suspensions.
  return !ADMIN_ONLY_ACTIONS.has(action);
}

export function getReportAgeHours(createdAtIso: string, nowMs = Date.now()): number {
  const createdMs = Date.parse(createdAtIso);
  if (Number.isNaN(createdMs)) return 0;
  return Math.max(0, (nowMs - createdMs) / (1000 * 60 * 60));
}

export function getReportSlaStatus(createdAtIso: string, nowMs = Date.now()): SlaStatus {
  const hours = getReportAgeHours(createdAtIso, nowMs);
  if (hours >= REPORT_SLA_OVERDUE_HOURS) return 'overdue';
  if (hours >= REPORT_SLA_WARNING_HOURS) return 'warning';
  return 'normal';
}

export interface GroupableReport {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
}

export interface GroupedReportItem<T extends GroupableReport = GroupableReport> {
  key: string;
  targetType: ReportTargetType;
  targetId: string;
  reports: T[];
  reportCount: number;
  reasons: Record<string, number>;
  primaryStatus: ReportStatus;
  oldestCreatedAt: string;
  newestCreatedAt: string;
  slaStatus: SlaStatus;
}

const SLA_RANK: Record<SlaStatus, number> = {
  overdue: 3,
  warning: 2,
  normal: 1,
};

function resolveGroupStatus(statuses: ReportStatus[]): ReportStatus {
  if (statuses.includes('open')) return 'open';
  if (statuses.includes('in_review')) return 'in_review';
  if (statuses.includes('actioned')) return 'actioned';
  return 'dismissed';
}

/**
 * Groups multiple reports targeting the same entity into one moderation queue item.
 * Sorted by urgency: SLA overdue -> warning -> highest report count -> oldest first.
 */
export function groupReportsByTarget<T extends GroupableReport>(
  reports: T[],
  nowMs = Date.now()
): GroupedReportItem<T>[] {
  const buckets = new Map<string, T[]>();

  for (const report of reports) {
    const key = `${report.targetType}:${report.targetId}`;
    const existing = buckets.get(key);
    if (existing) existing.push(report);
    else buckets.set(key, [report]);
  }

  const grouped: GroupedReportItem<T>[] = [];
  for (const [key, items] of buckets.entries()) {
    const sortedItems = [...items].sort(
      (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)
    );
    const reasons: Record<string, number> = {};
    for (const r of sortedItems) {
      reasons[r.reason] = (reasons[r.reason] ?? 0) + 1;
    }
    const oldest = sortedItems[0].createdAt;
    const newest = sortedItems[sortedItems.length - 1].createdAt;
    const primaryStatus = resolveGroupStatus(sortedItems.map((r) => r.status));
    const isResolved = primaryStatus === 'actioned' || primaryStatus === 'dismissed';

    grouped.push({
      key,
      targetType: sortedItems[0].targetType,
      targetId: sortedItems[0].targetId,
      reports: sortedItems,
      reportCount: sortedItems.length,
      reasons,
      primaryStatus,
      oldestCreatedAt: oldest,
      newestCreatedAt: newest,
      slaStatus: isResolved ? 'normal' : getReportSlaStatus(oldest, nowMs),
    });
  }

  return grouped.sort((a, b) => {
    const slaDiff = SLA_RANK[b.slaStatus] - SLA_RANK[a.slaStatus];
    if (slaDiff !== 0) return slaDiff;
    const countDiff = b.reportCount - a.reportCount;
    if (countDiff !== 0) return countDiff;
    return Date.parse(a.oldestCreatedAt) - Date.parse(b.oldestCreatedAt);
  });
}
