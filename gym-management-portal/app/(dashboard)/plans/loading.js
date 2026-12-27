export default function PlansLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading plans">
      <div className="space-y-2">
        <div className="h-7 w-52 bg-graphite" />
        <div className="h-4 w-96 max-w-full bg-graphite/60" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="space-y-4 border border-borderdark bg-charcoal p-5">
            <div className="h-5 w-40 bg-graphite/80" />
            <div className="h-7 w-32 bg-graphite/70" />
            <div className="h-12 w-full bg-graphite/50" />
          </div>
        ))}
      </div>
    </div>
  );
}
