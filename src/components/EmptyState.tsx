import React from 'react';
import { LucideIcon, FolderOpen } from 'lucide-react';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export default function EmptyState({
  icon: Icon = FolderOpen,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}: EmptyStateProps) {
  return (
    <div className="bg-surface dark:bg-surface-container border border-outline-variant/50 rounded-2xl p-10 md:p-16 flex flex-col items-center justify-center text-center shadow-sm max-w-lg mx-auto my-6 animate-fade-in">
      <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-5 text-primary">
        <Icon className="w-8 h-8" />
      </div>

      <h3 className="text-xl font-extrabold text-on-surface mb-2 tracking-tight">
        {title}
      </h3>

      <p className="text-xs text-on-surface-variant max-w-sm leading-relaxed mb-6">
        {description}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {actionLabel && onAction && (
          <button
            onClick={onAction}
            className="btn-primary text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            {actionLabel}
          </button>
        )}

        {secondaryActionLabel && onSecondaryAction && (
          <button
            onClick={onSecondaryAction}
            className="btn-outline text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer hover:bg-surface-elevated transition-all"
          >
            {secondaryActionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
