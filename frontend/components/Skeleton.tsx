/**
 * Skeleton loading components — use while data is loading.
 */

export function SkeletonLine({ width = 'full', height = 4 }: { width?: string | number; height?: number }) {
  const w = typeof width === 'number' ? `${width}px` : `${width === 'full' ? '100%' : width}`;
  return (
    <div className="animate-pulse rounded-full"
      style={{ width: w, height: `${height * 4}px`, background: 'var(--border)' }} />
  );
}

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div className="card animate-pulse p-5 space-y-3">
      <SkeletonLine width="60%" height={4} />
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonLine key={i} width={i === rows - 1 ? '40%' : '100%'} height={3} />
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="card overflow-hidden animate-pulse">
      {/* Header */}
      <div className="flex gap-4 px-5 py-3.5" style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-3 flex-1 rounded-full" style={{ background: 'var(--border)' }} />
        ))}
      </div>
      {/* Rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4 px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          {Array.from({ length: cols }).map((_, j) => (
            <div key={j} className="h-3 flex-1 rounded-full" style={{ background: 'var(--border)', opacity: 1 - i * 0.1 }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonStatGrid({ count = 4 }: { count?: number }) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-${count}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-3xl p-5 animate-pulse"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 rounded-full" style={{ background: 'var(--border)' }} />
            <div className="h-5 w-5 rounded-full" style={{ background: 'var(--border)' }} />
          </div>
          <div className="mt-3 h-9 w-16 rounded-xl" style={{ background: 'var(--border)' }} />
        </div>
      ))}
    </div>
  );
}
