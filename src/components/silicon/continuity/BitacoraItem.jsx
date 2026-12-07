import Md from '@/components/silicon/continuity/Md';
import { horaSantiago } from '@/lib/fechas';
import { PROCEDENCIA_LABEL, TIPO_DOT, TIPO_LABEL, TIPO_TONE } from '@/lib/bitacora-tipos';

export default function BitacoraItem({ item }) {
  return <li className="relative">
    <i className={`absolute -left-[1.62rem] top-5 h-2.5 w-2.5 rounded-full ring-4 ring-background ${TIPO_DOT[item.tipo]}`} aria-hidden="true" />
    <article className="sb-surface grid gap-2 p-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <time className="font-mono text-muted-foreground" dateTime={item.momento}>{horaSantiago(item.momento)}</time>
        <span className={`rounded-full border px-2 py-0.5 font-semibold ${TIPO_TONE[item.tipo]}`}>{TIPO_LABEL[item.tipo]}</span>
        <span className="text-muted-foreground">{PROCEDENCIA_LABEL[item.procedencia]}{item.actor ? ` · ${item.actor}` : ''}</span>
        {item.referencia && <span className="ml-auto font-mono text-primary">{item.referencia}</span>}
      </div>
      <h4 className="font-heading text-lg leading-snug">{item.titulo}</h4>
      <Md className="text-sm">{item.detalle}</Md>
      {item.siguiente_accion && <p className="text-sm text-foreground/90"><span className="sb-ctl-label mr-2">Próximo paso</span>{item.siguiente_accion}</p>}
    </article>
  </li>;
}