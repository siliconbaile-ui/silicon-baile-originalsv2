import { Link } from '@tanstack/react-router';
import { ESTADOS, ESTADO_BAR, ESTADO_DOT } from '@/lib/control-estados';

export default function ControlSummary({ counts, total, active }) {
  const filters = [['todos', 'Todos', total], ...ESTADOS.map(([key, label]) => [key, label, counts[key] ?? 0])];
  const reading = ESTADOS.map(([key, label]) => `${label} ${counts[key] ?? 0}`).join(', ');
  return <div className="sb-surface grid gap-4 p-5">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="sb-ctl-label">Bloqueos activos</p>
        <p className="mt-1 font-heading text-5xl leading-none">{counts.bloqueado ?? 0}<span className="ml-2 font-body text-base text-muted-foreground">de {total} piezas</span></p>
      </div>
      <p className="max-w-md text-sm text-muted-foreground">Cada segmento es una pieza del inventario. Elige un estado para trabajar solo con esas piezas.</p>
    </div>
    <div className="sb-ctl-meter" role="img" aria-label={`Distribución del inventario: ${reading}`}>
      {total > 0 && ESTADOS.map(([key]) => counts[key] ? <span key={key} className={ESTADO_BAR[key]} style={{ width: `${(counts[key] / total) * 100}%` }} /> : null)}
    </div>
    <nav className="flex flex-wrap gap-2" aria-label="Filtrar por estado">
      {filters.map(([key, label, n]) => <Link key={key} to="/control" search={key === 'bloqueado' ? {} : { estado: key }} className="sb-ctl-chip" aria-current={active === key ? 'page' : undefined}>
        {key !== 'todos' && <i className={`sb-led ${ESTADO_DOT[key]}`} aria-hidden="true" />}{label}<b>{n}</b>
      </Link>)}
    </nav>
  </div>;
}