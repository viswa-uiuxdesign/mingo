'use client';

import {
  groupReportsByTarget,
  type GroupedReportItem,
  type ReportStatus,
  type ReportTargetType,
} from '@mingo/shared';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { AppShell } from '@/components/app-shell';
import { ConfirmActionModal } from '@/components/confirm-action-modal';
import { SlaBadge } from '@/components/sla-badge';
import { StatusBadge } from '@/components/status-badge';
import { FilterPill, UserAvatar } from '@/components/ui-helpers';
import { useAdmin } from '@/lib/admin-context';
import type { AdminMessageContextRow, AdminReportRecord } from '@/lib/demo-data';

type ModalIntent =
  | null
  | { kind: 'dismiss' }
  | { kind: 'in_review' }
  | { kind: 'warn_user'; userId: string; userName: string }
  | { kind: 'hide_post'; postId: string }
  | { kind: 'cancel_plan'; planId: string; title: string }
  | { kind: 'suspend_user'; userId: string; userName: string };

function ReportsContent() {
  const {
    reports,
    users,
    plans,
    posts,
    canAct,
    getMessageContext,
    resolveReportTarget,
    setPostStatus,
    cancelPlan,
    warnUser,
    setUserStatus,
  } = useAdmin();

  const [statusTab, setStatusTab] = useState<'active' | ReportStatus>('active');
  const [typeFilter, setTypeFilter] = useState<'all' | ReportTargetType>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [msgContext, setMsgContext] = useState<AdminMessageContextRow[]>([]);
  const [loadingContext, setLoadingContext] = useState(false);
  const [modal, setModal] = useState<ModalIntent>(null);

  const groupedAll = useMemo(() => groupReportsByTarget(reports), [reports]);

  const filteredGroups = useMemo(() => {
    return groupedAll.filter((g) => {
      if (typeFilter !== 'all' && g.targetType !== typeFilter) return false;
      if (statusTab === 'active') return g.primaryStatus === 'open' || g.primaryStatus === 'in_review';
      return g.primaryStatus === statusTab;
    });
  }, [groupedAll, statusTab, typeFilter]);

  // Auto-select first item on desktop Inbox split-view
  const selected = useMemo(() => {
    if (selectedKey) {
      const hit = groupedAll.find((g) => g.key === selectedKey);
      if (hit) return hit;
    }
    return filteredGroups[0] ?? null;
  }, [groupedAll, filteredGroups, selectedKey]);

  useEffect(() => {
    if (!selected || selected.targetType !== 'message') {
      setMsgContext([]);
      return;
    }
    let active = true;
    setLoadingContext(true);
    getMessageContext(selected.reports[0].id, selected.targetId)
      .then((rows) => {
        if (active) setMsgContext(rows);
      })
      .finally(() => {
        if (active) setLoadingContext(false);
      });
    return () => {
      active = false;
    };
  }, [selected, getMessageContext]);

  const describeTarget = (g: GroupedReportItem<AdminReportRecord>) => {
    if (g.targetType === 'user') {
      const u = users.find((x) => x.id === g.targetId);
      return u ? `${u.name} (@${u.username})` : g.targetId;
    }
    if (g.targetType === 'plan') return plans.find((x) => x.id === g.targetId)?.title ?? g.targetId;
    if (g.targetType === 'post') {
      const po = posts.find((x) => x.id === g.targetId);
      return po ? `"${po.caption.slice(0, 62)}${po.caption.length > 62 ? '…' : ''}"` : g.targetId;
    }
    return 'Flagged message in Marine Drive group chat';
  };

  const getThumb = (g: GroupedReportItem<AdminReportRecord>) => {
    if (g.targetType === 'post') return posts.find((p) => p.id === g.targetId)?.imageUrl || '/demo/hangout_cafe.jpg';
    if (g.targetType === 'plan') return plans.find((p) => p.id === g.targetId)?.imageUrl || '/demo/trip_hills.jpg';
    if (g.targetType === 'message') return '/demo/marine_run.jpg';
    return null;
  };

  const targetUser = selected?.targetType === 'user' ? users.find((u) => u.id === selected.targetId) : null;
  const targetPost = selected?.targetType === 'post' ? posts.find((p) => p.id === selected.targetId) : null;
  const targetPlan = selected?.targetType === 'plan' ? plans.find((p) => p.id === selected.targetId) : null;
  const canSuspend = canAct('suspend_user');

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Reports Inbox</h1>
        <p className="text-sm" style={{ color: 'var(--sub)' }}>
          Grouped by target and prioritized by SLA (24h warning · 48h overdue). Select any item on the left to review and take action.
        </p>
      </div>

      {/* Status Underline Tabs + Type Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3" style={{ borderBottom: '1px solid var(--sep)' }}>
        <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'active', label: 'Active Queue' },
              { id: 'open', label: 'Open' },
              { id: 'in_review', label: 'In Review' },
              { id: 'actioned', label: 'Actioned' },
              { id: 'dismissed', label: 'Dismissed' },
            ] as const
          ).map((tab) => {
            const active = statusTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusTab(tab.id);
                  setSelectedKey(null);
                }}
                className="relative pb-3 -mb-3.5 text-sm whitespace-nowrap transition-colors"
                style={{
                  color: active ? 'var(--text)' : 'var(--sub)',
                  fontWeight: active ? 600 : 500,
                }}>
                {tab.label}
                {active ? (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-full" style={{ backgroundColor: 'var(--text)' }} />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(['all', 'post', 'message', 'plan', 'user'] as const).map((tp) => (
            <FilterPill
              key={tp}
              label={tp === 'all' ? 'All' : tp.charAt(0).toUpperCase() + tp.slice(1) + 's'}
              active={typeFilter === tp}
              onClick={() => {
                setTypeFilter(tp);
                setSelectedKey(null);
              }}
            />
          ))}
        </div>
      </div>

      {/* Two-pane Airbnb Inbox Split-View */}
      {filteredGroups.length === 0 ? (
        <div
          className="rounded-3xl p-12 text-center space-y-2"
          style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}>
          <img
            src="/demo/illus_empty_plans.jpg"
            alt="Clear queue"
            className="w-28 h-28 mx-auto rounded-2xl object-contain bg-white"
          />
          <div className="text-base font-semibold pt-2">All caught up!</div>
          <p className="text-xs" style={{ color: 'var(--sub)' }}>
            No reports match this status and filter right now.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Queue Column */}
          <div className="lg:col-span-5 space-y-2.5">
            {filteredGroups.map((g) => {
              const isSelected = selected?.key === g.key;
              const thumb = getThumb(g);
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setSelectedKey(g.key)}
                  className="w-full text-left rounded-2xl p-3.5 flex items-start gap-3.5 transition-all"
                  style={{
                    backgroundColor: isSelected ? 'var(--elevated)' : 'var(--surface)',
                    border: `1.5px solid ${isSelected ? 'var(--text)' : 'var(--border)'}`,
                    boxShadow: isSelected ? 'var(--shadow-card)' : 'none',
                  }}>
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={g.targetType}
                      className="w-16 h-16 rounded-xl object-cover shrink-0"
                    />
                  ) : (
                    <UserAvatar
                      name={users.find((u) => u.id === g.targetId)?.name || 'User'}
                      size={56}
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--sub)' }}>
                        {g.targetType} · {g.reportCount} report{g.reportCount === 1 ? '' : 's'}
                      </span>
                      <SlaBadge slaStatus={g.slaStatus} oldestCreatedAt={g.oldestCreatedAt} />
                    </div>
                    <div className="text-sm font-semibold leading-snug line-clamp-2">
                      {describeTarget(g)}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <StatusBadge status={g.primaryStatus} />
                      <span className="text-[11px] capitalize" style={{ color: 'var(--sub)' }}>
                        {Object.keys(g.reasons).map((r) => r.replace(/_/g, ' ')).join(', ')}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Live Review Pane */}
          {selected ? (
            <div
              className="lg:col-span-7 rounded-3xl overflow-hidden lg:sticky lg:top-[96px]"
              style={{
                backgroundColor: 'var(--elevated)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-card)',
              }}>
              {/* Header */}
              <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-3" style={{ borderBottom: '1px solid var(--sep)' }}>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg font-semibold capitalize">{selected.targetType} review</h2>
                    <SlaBadge slaStatus={selected.slaStatus} oldestCreatedAt={selected.oldestCreatedAt} />
                    <StatusBadge status={selected.primaryStatus} />
                  </div>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--sub)' }}>
                    {selected.reportCount} grouped report{selected.reportCount === 1 ? '' : 's'} · oldest filed{' '}
                    {new Date(selected.oldestCreatedAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {/* Target Card with Real Photo */}
                {targetPost ? (
                  <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                    {targetPost.imageUrl ? (
                      <div className="relative aspect-[16/8]">
                        <img src={targetPost.imageUrl} alt="Reported post" className="w-full h-full object-cover" />
                        <span className="photo-badge absolute top-3 left-3 px-3 py-1 rounded-full text-[11px] font-semibold">
                          Post · {targetPost.city}
                        </span>
                      </div>
                    ) : null}
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={targetPost.authorName} size={32} />
                          <div className="text-xs">
                            <span className="font-semibold">{targetPost.authorName}</span>{' '}
                            <span style={{ color: 'var(--sub)' }}>@{targetPost.authorUsername}</span>
                          </div>
                        </div>
                        <StatusBadge status={targetPost.status} />
                      </div>
                      <p className="text-sm leading-relaxed">{targetPost.caption}</p>
                    </div>
                  </div>
                ) : null}

                {targetPlan ? (
                  <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
                    {targetPlan.imageUrl ? (
                      <div className="relative aspect-[16/8]">
                        <img src={targetPlan.imageUrl} alt={targetPlan.title} className="w-full h-full object-cover" />
                        <span className="photo-badge absolute top-3 left-3 px-3 py-1 rounded-full text-[11px] font-semibold capitalize">
                          {targetPlan.type} · {targetPlan.visibility}
                        </span>
                      </div>
                    ) : null}
                    <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-base font-semibold">{targetPlan.title}</div>
                        <div className="text-xs" style={{ color: 'var(--sub)' }}>
                          Host: {targetPlan.hostName} · {targetPlan.city} · {targetPlan.confirmedCount}/{targetPlan.capacity} going
                        </div>
                      </div>
                      <StatusBadge status={targetPlan.status} />
                    </div>
                  </div>
                ) : null}

                {targetUser ? (
                  <div
                    className="rounded-2xl p-5 flex items-center justify-between gap-4"
                    style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}>
                    <div className="flex items-center gap-3.5">
                      <UserAvatar name={targetUser.name} size={52} />
                      <div>
                        <div className="text-base font-semibold">{targetUser.name}</div>
                        <div className="text-xs" style={{ color: 'var(--sub)' }}>
                          @{targetUser.username} · {targetUser.city}
                        </div>
                        <div className="text-xs mt-1" style={{ color: 'var(--sub)' }}>
                          {targetUser.warningsCount} warnings · {targetUser.reportsAgainstCount} reports · {targetUser.hostedPlansCount} plans
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={targetUser.status} />
                  </div>
                ) : null}

                {selected.targetType === 'message' ? (
                  <div className="space-y-3">
                    <div
                      className="rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs"
                      style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--sub)' }}>
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      Privacy window: showing only the flagged message and up to ±5 surrounding messages.
                    </div>
                    {loadingContext ? (
                      <div className="text-xs" style={{ color: 'var(--sub)' }}>Loading message context…</div>
                    ) : (
                      <div className="space-y-2">
                        {msgContext.map((m) => (
                          <div
                            key={m.id}
                            className="rounded-2xl px-4 py-3 text-xs space-y-1"
                            style={{
                              backgroundColor: m.isReported ? 'var(--danger-surface)' : 'var(--surface)',
                              border: `1.5px solid ${m.isReported ? 'var(--danger)' : 'transparent'}`,
                            }}>
                            <div className="flex items-center justify-between">
                              <span className="font-semibold">
                                {m.senderName} <span className="font-normal" style={{ color: 'var(--sub)' }}>@{m.senderUsername}</span>
                              </span>
                              {m.isReported ? (
                                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--danger)' }}>
                                  Reported
                                </span>
                              ) : null}
                            </div>
                            <p className="text-[13px] leading-relaxed">{m.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Reporter notes */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--sub)' }}>
                    Reports filed (internal only)
                  </div>
                  <div className="space-y-2">
                    {selected.reports.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-2xl p-3.5 flex items-start gap-3"
                        style={{ backgroundColor: 'var(--surface)' }}>
                        <UserAvatar name={r.reporterName} size={32} />
                        <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold capitalize">{r.reason.replace(/_/g, ' ')}</span>
                            <span style={{ color: 'var(--sub)' }}>{new Date(r.createdAt).toLocaleDateString()}</span>
                          </div>
                          <p style={{ color: 'var(--text)' }}>{r.details || 'No additional details.'}</p>
                          <div style={{ color: 'var(--sub)' }}>Filed by {r.reporterName}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div
                className="px-6 py-4 flex flex-wrap items-center gap-2.5"
                style={{ backgroundColor: 'var(--surface)', borderTop: '1px solid var(--sep)' }}>
                {targetPost && targetPost.status === 'active' ? (
                  <button
                    type="button"
                    onClick={() => setModal({ kind: 'hide_post', postId: targetPost.id })}
                    className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--accent)' }}>
                    <EyeOff className="w-3.5 h-3.5" /> Hide post
                  </button>
                ) : null}

                {targetPlan && targetPlan.status === 'published' ? (
                  <button
                    type="button"
                    onClick={() => setModal({ kind: 'cancel_plan', planId: targetPlan.id, title: targetPlan.title })}
                    className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold text-white"
                    style={{ backgroundColor: 'var(--danger)' }}>
                    <Ban className="w-3.5 h-3.5" /> Cancel plan
                  </button>
                ) : null}

                {targetUser ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setModal({ kind: 'warn_user', userId: targetUser.id, userName: targetUser.name })}
                      className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold"
                      style={{ backgroundColor: 'var(--warning-surface)', color: 'var(--warning)', border: '1px solid var(--warning)' }}>
                      <AlertTriangle className="w-3.5 h-3.5" /> Warn user
                    </button>
                    <button
                      type="button"
                      disabled={!canSuspend || targetUser.status === 'suspended'}
                      title={!canSuspend ? 'Admin role required to suspend accounts' : undefined}
                      onClick={() => setModal({ kind: 'suspend_user', userId: targetUser.id, userName: targetUser.name })}
                      className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold text-white disabled:opacity-40"
                      style={{ backgroundColor: 'var(--danger)' }}>
                      <Ban className="w-3.5 h-3.5" /> {canSuspend ? 'Suspend user' : 'Admin only'}
                    </button>
                  </>
                ) : null}

                {selected.targetType === 'message' ? (
                  <button
                    type="button"
                    onClick={() => setModal({ kind: 'warn_user', userId: 'u-rohan', userName: 'Rohan Mehta' })}
                    className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold"
                    style={{ backgroundColor: 'var(--warning-surface)', color: 'var(--warning)', border: '1px solid var(--warning)' }}>
                    <AlertTriangle className="w-3.5 h-3.5" /> Warn sender
                  </button>
                ) : null}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setModal({ kind: 'in_review' })}
                    className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold"
                    style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--border-strong)' }}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> In review
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal({ kind: 'dismiss' })}
                    className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-xl text-xs font-semibold"
                    style={{ backgroundColor: 'var(--elevated)', border: '1px solid var(--text)' }}>
                    <ShieldCheck className="w-3.5 h-3.5" /> Dismiss
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(modal)}
        title={
          modal?.kind === 'hide_post'
            ? 'Hide reported post?'
            : modal?.kind === 'cancel_plan'
              ? `Cancel "${modal.title}"?`
              : modal?.kind === 'warn_user'
                ? `Send warning to ${modal.userName}?`
                : modal?.kind === 'suspend_user'
                  ? `Suspend ${modal.userName}?`
                  : modal?.kind === 'dismiss'
                    ? 'Dismiss grouped reports?'
                    : 'Mark reports in review?'
        }
        description={
          modal?.kind === 'suspend_user'
            ? 'Admin action: suspends account access and automatically cancels upcoming published plans.'
            : 'Logged permanently in the immutable Audit Log. Reporter identity is never revealed.'
        }
        confirmLabel={
          modal?.kind === 'hide_post'
            ? 'Hide post'
            : modal?.kind === 'cancel_plan'
              ? 'Cancel plan'
              : modal?.kind === 'warn_user'
                ? 'Send warning'
                : modal?.kind === 'suspend_user'
                  ? 'Suspend account'
                  : modal?.kind === 'dismiss'
                    ? 'Dismiss reports'
                    : 'Save status'
        }
        destructive={modal?.kind === 'hide_post' || modal?.kind === 'cancel_plan' || modal?.kind === 'suspend_user'}
        onClose={() => setModal(null)}
        onConfirm={async (reason) => {
          if (!selected || !modal) return { ok: false, error: 'Missing selection.' };
          if (modal.kind === 'hide_post') return setPostStatus(modal.postId, 'hidden', reason);
          if (modal.kind === 'cancel_plan') return cancelPlan(modal.planId, reason);
          if (modal.kind === 'warn_user') {
            const r = await warnUser(modal.userId, reason);
            if (r.ok) await resolveReportTarget(selected.targetType, selected.targetId, 'actioned', reason);
            return r;
          }
          if (modal.kind === 'suspend_user') {
            const r = await setUserStatus(modal.userId, 'suspended', reason);
            if (r.ok) await resolveReportTarget(selected.targetType, selected.targetId, 'actioned', reason);
            return r;
          }
          if (modal.kind === 'dismiss') return resolveReportTarget(selected.targetType, selected.targetId, 'dismissed', reason);
          return resolveReportTarget(selected.targetType, selected.targetId, 'in_review', reason);
        }}
      />
    </div>
  );
}

export default function ReportsPage() {
  return (
    <AppShell>
      <ReportsContent />
    </AppShell>
  );
}
