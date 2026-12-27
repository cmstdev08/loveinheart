import React from 'react';

export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`animate-pulse rounded-2xl bg-rose-100/70 dark:bg-slate-800/80 ${className}`}
  />
);
