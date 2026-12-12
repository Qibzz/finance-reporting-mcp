import { cn } from '@/lib/utils';
import React from 'react';

export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <div className={cn('animate-pulse rounded-xl bg-surface-container', className)} style={style} />
  );
}

// ── Stat card row (4 cards) ─────────────────────────────────────────────────
export function StatCardsSkeleton() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-5 space-y-3">
          <Skeleton className="w-10 h-10 rounded-xl" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-32" />
        </div>
      ))}
    </div>
  );
}

// ── Trend chart block ───────────────────────────────────────────────────────
export function TrendChartSkeleton() {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6">
      <Skeleton className="h-5 w-40 mb-2" />
      <Skeleton className="h-3 w-64 mb-6" />
      <div className="flex items-end gap-2 h-40">
        {[60, 40, 75, 50, 85, 65].map((h, i) => (
          <div key={i} className="flex-1 flex items-end gap-0.5">
            <Skeleton className="w-2/5 rounded-t" style={{ height: `${h}%` }} />
            <Skeleton className="w-2/5 rounded-t opacity-60" style={{ height: `${h * 0.6}%` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-4 mt-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-3 w-24" />
      </div>
    </div>
  );
}

// ── Recent reports list ─────────────────────────────────────────────────────
export function RecentReportsSkeleton() {
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-3 w-16" />
      </div>
      <div className="space-y-3">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-surface-container">
            <Skeleton className="w-8 h-8 rounded-lg flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
            <div className="space-y-1 text-right">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-2.5 w-14 ml-auto" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Table rows skeleton ─────────────────────────────────────────────────────
export function TableRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <>
      {[...Array(rows)].map((_, i) => (
        <tr key={i} className="border-b border-outline-variant">
          <td className="px-4 py-3">
            <Skeleton className="h-4 w-40 mb-1.5" />
            <Skeleton className="h-3 w-24" />
          </td>
          <td className="px-4 py-3"><Skeleton className="h-4 w-20" /></td>
          <td className="px-4 py-3 text-right"><Skeleton className="h-4 w-24 ml-auto" /></td>
          <td className="px-4 py-3 hidden md:table-cell"><Skeleton className="h-4 w-20" /></td>
          <td className="px-4 py-3 hidden sm:table-cell"><Skeleton className="h-6 w-16 rounded-full" /></td>
          <td className="px-4 py-3 hidden lg:table-cell"><Skeleton className="h-6 w-20 rounded-full" /></td>
          <td className="px-4 py-3"><Skeleton className="h-7 w-14 rounded-lg" /></td>
        </tr>
      ))}
    </>
  );
}

