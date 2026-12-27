import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function PaginationBar({ page, totalPages, total, basePath, searchParams = {} }) {
  function buildHref(targetPage) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(searchParams)) {
      if (v !== undefined && v !== null && v !== '' && k !== 'page') {
        params.set(k, String(v));
      }
    }
    params.set('page', String(targetPage));
    return `${basePath}?${params.toString()}`;
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-borderdark pt-4 text-xs text-zinc-400">
      <span>
        Showing page <strong className="text-white">{page}</strong> of{' '}
        <strong className="text-white">{totalPages}</strong> ({total} total records)
      </span>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link
            href={buildHref(page - 1)}
            className="inline-flex items-center gap-1 border border-borderdark bg-charcoal px-3 py-1.5 text-zinc-200 hover:border-zinc-500"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1 border border-borderdark/50 bg-obsidian px-3 py-1.5 text-zinc-600">
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </span>
        )}
        {page < totalPages ? (
          <Link
            href={buildHref(page + 1)}
            className="inline-flex items-center gap-1 border border-borderdark bg-charcoal px-3 py-1.5 text-zinc-200 hover:border-zinc-500"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className="inline-flex items-center gap-1 border border-borderdark/50 bg-obsidian px-3 py-1.5 text-zinc-600">
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </div>
  );
}
