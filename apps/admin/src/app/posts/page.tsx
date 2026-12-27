'use client';

import type { PostStatus } from '@mingo/shared';
import { Download, Eye, EyeOff, MapPin, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { AppShell } from '@/components/app-shell';
import { ConfirmActionModal } from '@/components/confirm-action-modal';
import { StatusBadge } from '@/components/status-badge';
import { FilterPill, UserAvatar } from '@/components/ui-helpers';
import { useAdmin } from '@/lib/admin-context';
import { exportRowsToCsv } from '@/lib/csv';
import type { AdminPostRecord } from '@/lib/demo-data';

type PostModal = null | { kind: 'hidden' | 'active' | 'deleted'; post: AdminPostRecord };

function PostsContent() {
  const { posts, setPostStatus } = useAdmin();
  const [statusFilter, setStatusFilter] = useState<'all' | PostStatus>('all');
  const [modal, setModal] = useState<PostModal>(null);

  const filtered = useMemo(
    () => posts.filter((p) => (statusFilter === 'all' ? true : p.status === statusFilter)),
    [posts, statusFilter]
  );

  const handleExport = () => {
    exportRowsToCsv(
      'mingo-posts.csv',
      [
        { key: 'authorName', label: 'Author' },
        { key: 'city', label: 'City' },
        { key: 'status', label: 'Status' },
        { key: 'reportsCount', label: 'Reports' },
        { key: 'caption', label: 'Caption' },
      ],
      filtered.map((p) => ({
        authorName: p.authorName,
        city: p.city,
        status: p.status,
        reportsCount: p.reportsCount,
        caption: p.caption,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[28px] font-semibold tracking-[-0.025em]">Posts</h1>
          <p className="text-sm" style={{ color: 'var(--sub)' }}>
            Editorial photo view matching the MinGo Community feed. Hide, restore, or remove posts with author notices.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold hover:opacity-80"
          style={{ border: '1px solid var(--border-strong)' }}>
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <FilterPill label="All posts" active={statusFilter === 'all'} count={posts.length} onClick={() => setStatusFilter('all')} />
        <FilterPill label="Active" active={statusFilter === 'active'} count={posts.filter((p) => p.status === 'active').length} onClick={() => setStatusFilter('active')} />
        <FilterPill label="Hidden" active={statusFilter === 'hidden'} count={posts.filter((p) => p.status === 'hidden').length} onClick={() => setStatusFilter('hidden')} />
        <FilterPill label="Deleted" active={statusFilter === 'deleted'} count={posts.filter((p) => p.status === 'deleted').length} onClick={() => setStatusFilter('deleted')} />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl p-12 text-center" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--border)' }}>
          <div className="text-base font-semibold">No posts match this filter</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((p) => (
            <article
              key={p.id}
              className="flex flex-col rounded-3xl overflow-hidden transition-shadow"
              style={{
                backgroundColor: 'var(--elevated)',
                border: '1px solid var(--border)',
                boxShadow: 'var(--shadow-card)',
              }}>
              <div className="relative aspect-[4/3]" style={{ backgroundColor: 'var(--surface)' }}>
                <img
                  src={p.imageUrl || '/demo/hangout_cafe.jpg'}
                  alt={p.caption}
                  className="w-full h-full object-cover"
                  style={{ opacity: p.status === 'hidden' || p.status === 'deleted' ? 0.55 : 1 }}
                />
                <div className="absolute top-3 left-3">
                  <StatusBadge status={p.status} />
                </div>
                {p.reportsCount > 0 ? (
                  <span
                    className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white tabular-nums"
                    style={{ backgroundColor: 'var(--danger)' }}>
                    {p.reportsCount} report{p.reportsCount === 1 ? '' : 's'}
                  </span>
                ) : null}
              </div>

              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex items-center gap-2.5">
                  <UserAvatar name={p.authorName} size={32} />
                  <div className="min-w-0 text-xs">
                    <div className="font-semibold truncate">{p.authorName}</div>
                    <div className="inline-flex items-center gap-1 truncate" style={{ color: 'var(--sub)' }}>
                      <MapPin className="w-3 h-3 shrink-0" />
                      {p.placeLabel ? `${p.placeLabel} · ` : ''}{p.city}
                    </div>
                  </div>
                </div>

                <p className="text-[13px] leading-relaxed flex-1">{p.caption}</p>

                <div className="flex items-center justify-between gap-2 pt-3" style={{ borderTop: '1px solid var(--sep)' }}>
                  <span className="text-xs tabular-nums" style={{ color: 'var(--sub)' }}>
                    {p.likesCount} like{p.likesCount === 1 ? '' : 's'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {p.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => setModal({ kind: 'hidden', post: p })}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
                        style={{ backgroundColor: 'var(--warning-surface)', color: 'var(--warning)' }}>
                        <EyeOff className="w-3.5 h-3.5" /> Hide
                      </button>
                    ) : p.status === 'hidden' ? (
                      <button
                        type="button"
                        onClick={() => setModal({ kind: 'active', post: p })}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
                        style={{ backgroundColor: 'var(--success-surface)', color: 'var(--success)' }}>
                        <Eye className="w-3.5 h-3.5" /> Restore
                      </button>
                    ) : null}
                    {p.status !== 'deleted' ? (
                      <button
                        type="button"
                        onClick={() => setModal({ kind: 'deleted', post: p })}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
                        style={{ backgroundColor: 'var(--danger-surface)', color: 'var(--danger)' }}>
                        <Trash2 className="w-3.5 h-3.5" /> Delete
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(modal)}
        title={modal?.kind === 'hidden' ? 'Hide post from feeds?' : modal?.kind === 'deleted' ? 'Delete post?' : 'Restore post to feeds?'}
        description={modal?.kind === 'active' ? 'Restores visibility across Community and Search.' : 'Notifies the author with the reason and logs the decision in the Audit Log.'}
        confirmLabel={modal?.kind === 'hidden' ? 'Hide post' : modal?.kind === 'deleted' ? 'Delete post' : 'Restore post'}
        destructive={modal?.kind === 'hidden' || modal?.kind === 'deleted'}
        onClose={() => setModal(null)}
        onConfirm={async (reason) => {
          if (!modal) return { ok: false, error: 'Missing post.' };
          return setPostStatus(modal.post.id, modal.kind, reason);
        }}
      />
    </div>
  );
}

export default function PostsPage() {
  return (
    <AppShell>
      <PostsContent />
    </AppShell>
  );
}
