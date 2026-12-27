export default function SettingsLoading() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading settings">
      <div className="space-y-2">
        <div className="h-7 w-64 bg-graphite" />
        <div className="h-4 w-96 max-w-full bg-graphite/60" />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-44 border border-borderdark bg-charcoal p-5" />
        <div className="h-44 border border-borderdark bg-charcoal p-5" />
      </div>
    </div>
  );
}
