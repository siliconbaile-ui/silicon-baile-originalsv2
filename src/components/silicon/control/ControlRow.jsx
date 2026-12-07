import { ESTADO_LABEL, ESTADO_TONE } from '@/lib/control-estados';
import StatusEditor from '@/components/silicon/control/StatusEditor';

export default function ControlRow({ item }) {
  return <article className="sb-surface grid gap-4 rounded-xl p-4 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-mono text-muted-foreground">{item.codigo}</span>
        <span className={`rounded-full border px-2.5 py-0.5 font-semibold ${ESTADO_TONE[item.estado] ?? ''}`}>{ESTADO_LABEL[item.estado] ?? item.estado}</span>
        {item.prioridad && <span className="rounded-full border border-border px-2.5 py-0.5">{item.prioridad}</span>}
        {item.area_destino && <span className="text-muted-foreground">{item.area_destino}</span>}
        {item.derechos && item.derechos !== 'no_aplica' && <span className="text-muted-foreground">Derechos: {item.derechos.replace('_', ' ')}</span>}
      </div>
      <h2 className="font-heading text-2xl leading-tight">{item.nombre}</h2>
      {item.bloqueo && <p className="text-sm text-destructive">Bloqueo: {item.bloqueo}</p>}
      {item.condicion && <p className="text-sm text-muted-foreground">Condición: {item.condicion}</p>}
      {item.evidencia && <p className="text-xs text-muted-foreground">Última evidencia: {item.evidencia}</p>}
    </div>
    <StatusEditor item={item} />
  </article>;
}