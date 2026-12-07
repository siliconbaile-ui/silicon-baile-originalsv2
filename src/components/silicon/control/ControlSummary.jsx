import { ESTADOS, ESTADO_TONE } from '@/lib/control-estados';

export default function ControlSummary({ counts, total }) {
  return <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-7">
    <div className="sb-surface rounded-lg p-3"><dt className="text-xs text-muted-foreground">Total</dt><dd className="font-heading text-3xl">{total}</dd></div>
    {ESTADOS.map(([key, label]) => <div key={key} className={`rounded-lg border p-3 ${ESTADO_TONE[key]}`}>
      <dt className="text-xs">{label}</dt><dd className="font-heading text-3xl text-foreground">{counts[key] ?? 0}</dd>
    </div>)}
  </dl>;
}