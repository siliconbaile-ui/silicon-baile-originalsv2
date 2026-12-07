import { EVENTO_LABEL, SEVERIDAD_DOT } from '@/lib/radio-constantes';
import { fechaCorta, horaSantiago } from '@/lib/fechas';
import EventoResolver from '@/components/silicon/radio-ops/EventoResolver';

export default function EventoRow({ evento, resolver = false }) {
  const abierta = evento.estado === 'abierta';
  return <li className={`sb-surface grid gap-1.5 p-4 ${abierta ? 'border-destructive/50' : ''}`}>
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <i className={`sb-led ${SEVERIDAD_DOT[evento.severidad] ?? SEVERIDAD_DOT.info}`} aria-hidden="true" />
      <span className="font-semibold uppercase tracking-wider text-foreground/85">{EVENTO_LABEL[evento.tipo]}</span>
      <time dateTime={evento.momento}>{fechaCorta(evento.momento)} · {horaSantiago(evento.momento)}</time>
      {evento.actor && <span>· {evento.actor}</span>}
      {evento.estado !== 'registrada' && <span className={`ml-auto font-semibold ${abierta ? 'text-destructive' : 'text-mint'}`}>{abierta ? 'Abierta' : 'Resuelta'}</span>}
    </div>
    <h3 className="font-heading text-lg leading-snug">{evento.titulo}</h3>
    {evento.detalle && <p className="text-sm text-foreground/85">{evento.detalle}</p>}
    {evento.resolucion && <p className="text-sm text-mint">Resolución: {evento.resolucion}</p>}
    {resolver && abierta && <EventoResolver id={evento.id} />}
  </li>;
}