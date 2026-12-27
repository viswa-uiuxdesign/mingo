'use client';

import { AlertTriangle, X } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ConfirmActionModal({
  open,
  title,
  description,
  confirmLabel,
  destructive = false,
  noteLabel = 'Moderation reason (logged in Audit Log)',
  notePlaceholder = 'Explain why this action is being taken (never shares reporter identity)...',
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  noteLabel?: string;
  notePlaceholder?: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
      setBusy(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please enter a reason (at least 3 characters).');
      return;
    }
    setBusy(true);
    setError(null);
    const res = await onConfirm(reason.trim());
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Action failed.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.48)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-6 space-y-4"
        style={{
          backgroundColor: 'var(--elevated)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-drawer)',
        }}>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 id="confirm-modal-title" className="text-base font-semibold">
              {title}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--sub)' }}>
              {description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 hover:opacity-75"
            style={{ backgroundColor: 'var(--surface)', color: 'var(--text)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold block" htmlFor="moderation-reason-input">
            {noteLabel}
          </label>
          <textarea
            id="moderation-reason-input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            maxLength={500}
            autoFocus
            placeholder={notePlaceholder}
            className="w-full rounded-xl px-3.5 py-2.5 text-sm outline-none focus:ring-2"
            style={{
              backgroundColor: 'var(--bg)',
              border: '1px solid var(--border-strong)',
              color: 'var(--text)',
            }}
          />
          <div className="text-[11px] flex justify-between" style={{ color: 'var(--sub)' }}>
            <span>Required · 3–500 characters</span>
            <span className="tabular-nums">{reason.length}/500</span>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium"
            style={{ backgroundColor: 'var(--danger-surface)', color: 'var(--danger)' }}>
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[10px] text-xs font-semibold"
            style={{
              backgroundColor: 'var(--surface)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
            }}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-[10px] text-xs font-semibold text-white disabled:opacity-60"
            style={{
              backgroundColor: destructive ? 'var(--danger)' : 'var(--accent)',
            }}>
            {busy ? 'Saving...' : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
