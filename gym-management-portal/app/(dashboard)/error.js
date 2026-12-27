'use client';

import { AlertTriangle, RotateCcw } from 'lucide-react';

export default function DashboardError({ error, reset }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center p-6">
      <div className="w-full max-w-md border border-rose-500/40 bg-charcoal p-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center bg-rose-950/60 text-rose-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-white">Something went wrong</h2>
        <p className="mt-2 text-sm text-zinc-400">
          {error?.message || 'Unable to load this page right now. Please try again.'}
        </p>
        <button
          type="button"
          onClick={() => reset()}
          className="mt-5 inline-flex items-center gap-2 bg-accent px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white hover:bg-accent-hover"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Try Again
        </button>
      </div>
    </div>
  );
}
