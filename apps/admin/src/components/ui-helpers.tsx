'use client';

export function FilterPill({
  label,
  active,
  count,
  onClick,
}: {
  label: string;
  active: boolean;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap"
      style={{
        backgroundColor: active ? 'var(--pill)' : 'var(--elevated)',
        color: active ? 'var(--pill-text)' : 'var(--text)',
        border: `1px solid ${active ? 'var(--pill)' : 'var(--border)'}`,
      }}>
      {label}
      {typeof count === 'number' ? (
        <span
          className="text-[11px] tabular-nums opacity-75">
          {count}
        </span>
      ) : null}
    </button>
  );
}

export function UserAvatar({
  name,
  bg,
  size = 40,
}: {
  name: string;
  bg?: string;
  size?: number;
}) {
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const palette = ['#222222', '#7C2D12', '#1E3A5F', '#065F46', '#6B21A8', '#9F1239'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const resolved = bg || palette[hash % palette.length];

  return (
    <span
      className="rounded-full inline-flex items-center justify-center font-semibold text-white shrink-0 select-none"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.34)),
        backgroundColor: resolved,
      }}>
      {initials}
    </span>
  );
}
