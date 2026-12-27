const STATUS_STYLES = {
  active: 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300',
  approved: 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300',
  paid: 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300',
  expired: 'border-orange-500/40 bg-orange-950/50 text-orange-300',
  inactive: 'border-zinc-600 bg-zinc-800/70 text-zinc-300',
  unpaid: 'border-zinc-600 bg-zinc-800/70 text-zinc-300',
};

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || 'border-zinc-700 bg-zinc-900 text-zinc-300';
  const label = String(status || '').replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${style}`}
    >
      {label}
    </span>
  );
}
