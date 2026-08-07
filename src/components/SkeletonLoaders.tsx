import React from 'react';

export function CardSkeleton() {
  return (
    <div className="bg-surface dark:bg-surface-container border border-outline-variant/40 rounded-2xl p-6 space-y-4 animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-outline-variant/30 rounded-xl" />
        <div className="space-y-2 flex-1">
          <div className="h-4 bg-outline-variant/30 rounded-md w-1/3" />
          <div className="h-3 bg-outline-variant/20 rounded-md w-1/2" />
        </div>
      </div>
      <div className="h-20 bg-outline-variant/20 rounded-xl" />
      <div className="flex gap-2">
        <div className="h-8 bg-outline-variant/30 rounded-lg w-24" />
        <div className="h-8 bg-outline-variant/20 rounded-lg w-24" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="bg-surface dark:bg-surface-container border border-outline-variant/40 rounded-2xl p-4 space-y-3 animate-pulse">
      <div className="h-10 bg-outline-variant/30 rounded-xl w-full" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-2">
          <div className="h-4 bg-outline-variant/20 rounded w-12" />
          <div className="h-4 bg-outline-variant/20 rounded flex-1" />
          <div className="h-4 bg-outline-variant/20 rounded w-20" />
          <div className="h-4 bg-outline-variant/20 rounded w-16" />
        </div>
      ))}
    </div>
  );
}

export function StatsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="bg-surface dark:bg-surface-container border border-outline-variant/40 rounded-2xl p-5 space-y-3 animate-pulse">
          <div className="flex justify-between items-center">
            <div className="h-3 bg-outline-variant/30 rounded w-20" />
            <div className="w-8 h-8 bg-outline-variant/30 rounded-xl" />
          </div>
          <div className="h-7 bg-outline-variant/40 rounded w-16" />
          <div className="h-2 bg-outline-variant/20 rounded w-28" />
        </div>
      ))}
    </div>
  );
}
