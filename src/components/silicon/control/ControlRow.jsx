import { ShieldAlert } from 'lucide-react';
import { ESTADO_DOT, ESTADO_LABEL } from '@/lib/control-estados';
import { fechaCorta } from '@/lib/fechas';
import StatusEditor from '@/components/silicon/control/StatusEditor';

export default function ControlRow({ item }) {
  const meta = [item.area_destino, item.tipo, item.derechos && item.derechos !== 'no_aplica' && `Derechos ${item.derechos.replace('_', ' ')}`, item.updated_date && `Actualizado ${fechaCorta(item.updated_date)}`].filter(Boolean);
  return <article className={`sb-ctl-row ${item.estado === 'bloqueado' ? 'is-blocked' : ''}`}>
    <div className="sb-ctl-id">
      <span className="font-mono text-xs text-muted-foreground">{item.codigo}</span>
      {item.prioridad && <span className={`sb-ctl-prio ${item.prioridad === 'P0' ? 'is-p0' : ''}`}>{item.prioridad}</span>}
    </div>
    <div className="grid min-w-0 content-start gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="font-heading text-xl leading-tight md:text-2xl">{item.nombre}</h2>
        <span className="sb-ctl-state"><i className={`sb-led ${ESTADO_DOT[item.estado] ?? ''}`} aria-hidden="true" />{ESTADO_LABEL[item.estado] ?? item.estado}</span>
      </div>
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{meta.join(' · ')}</p>
      {item.bloqueo && <p className="sb-ctl-callout"><ShieldAlert aria-hidden="true" />{item.bloqueo}</p>}
      {item.condicion && <p className="text-sm text-muted-foreground"><span className="text-foreground/85">Para avanzar:</span> {item.condicion}</p>}
      {item.evidencia && <p className="text-xs text-muted-foreground">Evidencia: {item.evidencia}</p>}
    </div>
    <StatusEditor item={item} />
  </article>;
}