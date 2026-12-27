import assert from 'node:assert/strict';
import test from 'node:test';

import {
  canPerformAdminAction,
  getReportSlaStatus,
  groupReportsByTarget,
  moderationActionSchema,
  type GroupableReport,
} from './admin.ts';

test('getReportSlaStatus classifies 24h warning and 48h overdue thresholds', () => {
  const now = Date.parse('2026-12-26T12:00:00Z');
  const h12 = new Date(now - 12 * 3600_000).toISOString();
  const h25 = new Date(now - 25 * 3600_000).toISOString();
  const h50 = new Date(now - 50 * 3600_000).toISOString();

  assert.equal(getReportSlaStatus(h12, now), 'normal');
  assert.equal(getReportSlaStatus(h25, now), 'warning');
  assert.equal(getReportSlaStatus(h50, now), 'overdue');
});

test('canPerformAdminAction enforces moderator vs admin permission boundary', () => {
  assert.equal(canPerformAdminAction('member', 'resolve_report'), false);
  assert.equal(canPerformAdminAction('moderator', 'resolve_report'), true);
  assert.equal(canPerformAdminAction('moderator', 'warn_user'), true);
  assert.equal(canPerformAdminAction('moderator', 'hide_post'), true);
  assert.equal(canPerformAdminAction('moderator', 'cancel_plan'), true);
  assert.equal(canPerformAdminAction('moderator', 'suspend_user'), false);
  assert.equal(canPerformAdminAction('moderator', 'reinstate_user'), false);
  assert.equal(canPerformAdminAction('admin', 'suspend_user'), true);
  assert.equal(canPerformAdminAction('admin', 'reinstate_user'), true);
});

test('groupReportsByTarget groups duplicate targets and orders by SLA urgency', () => {
  const now = Date.parse('2026-12-26T12:00:00Z');
  const reports: GroupableReport[] = [
    {
      id: 'r1',
      targetType: 'post',
      targetId: 'post-fresh',
      reason: 'spam',
      details: null,
      status: 'open',
      createdAt: new Date(now - 4 * 3600_000).toISOString(),
    },
    {
      id: 'r2',
      targetType: 'user',
      targetId: 'user-overdue',
      reason: 'harassment',
      details: 'Repeated insults',
      status: 'open',
      createdAt: new Date(now - 52 * 3600_000).toISOString(),
    },
    {
      id: 'r3',
      targetType: 'user',
      targetId: 'user-overdue',
      reason: 'spam',
      details: null,
      status: 'open',
      createdAt: new Date(now - 20 * 3600_000).toISOString(),
    },
    {
      id: 'r4',
      targetType: 'plan',
      targetId: 'plan-resolved',
      reason: 'other',
      details: null,
      status: 'actioned',
      createdAt: new Date(now - 72 * 3600_000).toISOString(),
    },
  ];

  const grouped = groupReportsByTarget(reports, now);
  assert.equal(grouped.length, 3);
  assert.equal(grouped[0].targetId, 'user-overdue');
  assert.equal(grouped[0].reportCount, 2);
  assert.equal(grouped[0].slaStatus, 'overdue');
  assert.deepEqual(grouped[0].reasons, { harassment: 1, spam: 1 });
  // Resolved items never flag as overdue
  const resolved = grouped.find((g) => g.targetId === 'plan-resolved');
  assert.equal(resolved?.slaStatus, 'normal');
});

test('moderationActionSchema rejects reasons shorter than 3 characters', () => {
  assert.equal(moderationActionSchema.safeParse({ reason: 'ok' }).success, false);
  assert.equal(
    moderationActionSchema.safeParse({ reason: 'Repeated harassment in chat' }).success,
    true
  );
});
