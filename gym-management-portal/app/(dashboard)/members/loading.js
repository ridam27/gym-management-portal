export default function MembersLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading members">
      <div className="space-y-2">
        <div className="h-7 w-48 bg-graphite" />
        <div className="h-4 w-96 max-w-full bg-graphite/60" />
      </div>

      <div className="flex flex-wrap items-center gap-3 border border-borderdark bg-charcoal p-4">
        <div className="h-9 min-w-[220px] flex-1 bg-graphite/60" />
        <div className="h-9 w-24 bg-graphite/60" />
        <div className="h-9 w-32 bg-graphite/60" />
      </div>

      <div className="border border-borderdark bg-charcoal">
        <div className="h-10 border-b border-borderdark bg-obsidian" />
        <div className="divide-y divide-borderdark">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 px-4 py-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 bg-graphite/70" />
                <div className="space-y-2">
                  <div className="h-4 w-36 bg-graphite/70" />
                  <div className="h-3 w-48 bg-graphite/50" />
                </div>
              </div>
              <div className="hidden h-4 w-24 bg-graphite/50 sm:block" />
              <div className="hidden h-4 w-28 bg-graphite/50 md:block" />
              <div className="h-6 w-20 bg-graphite/60" />
              <div className="h-8 w-28 bg-graphite/60" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
