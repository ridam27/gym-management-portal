export default function OverviewLoading() {
  return (
    <div className="space-y-8 animate-pulse" aria-busy="true" aria-label="Loading overview">
      <div className="space-y-2">
        <div className="h-7 w-60 bg-graphite" />
        <div className="h-4 w-96 max-w-full bg-graphite/60" />
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="border border-borderdark bg-charcoal p-5 space-y-3">
            <div className="h-3 w-24 bg-graphite/60" />
            <div className="h-8 w-16 bg-graphite/80" />
          </div>
        ))}
      </section>

      <section className="border border-borderdark bg-charcoal">
        <div className="h-12 border-b border-borderdark px-5 py-4">
          <div className="h-4 w-56 bg-graphite/60" />
        </div>
        <div className="divide-y divide-borderdark">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4 px-5 py-3.5">
              <div className="h-4 w-44 bg-graphite/70" />
              <div className="h-4 w-24 bg-graphite/50" />
              <div className="h-4 w-28 bg-graphite/50" />
              <div className="h-4 w-32 bg-graphite/40" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
