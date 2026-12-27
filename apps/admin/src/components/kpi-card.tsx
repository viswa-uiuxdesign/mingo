'use client';

export function KpiCard({
  label,
  value,
  delta,
  deltaTone = 'neutral',
  hint,
}: {
  label: string;
  value: string | number;
  delta?: string;
  deltaTone?: 'positive' | 'danger' | 'neutral';
  hint?: string;
}) {
  const deltaColor =
    deltaTone === 'positive'
      ? 'var(--success)'
      : deltaTone === 'danger'
        ? 'var(--danger)'
        : 'var(--sub)';

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <span className="text-[13px] font-medium" style={{ color: 'var(--sub)' }}>
        {label}
      </span>
      <div className="flex items-baseline gap-2.5 flex-wrap">
        <span className="text-[30px] leading-tight font-semibold tracking-[-0.03em] tabular-nums">
          {value}
        </span>
        {delta ? (
          <span className="text-xs font-semibold tabular-nums" style={{ color: deltaColor }}>
            {delta}
          </span>
        ) : null}
      </div>
      {hint ? (
        <span className="text-xs" style={{ color: 'var(--sub)' }}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
