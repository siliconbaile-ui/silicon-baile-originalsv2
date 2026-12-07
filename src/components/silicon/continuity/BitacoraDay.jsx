import BitacoraItem from '@/components/silicon/continuity/BitacoraItem';
import { diaLargo } from '@/lib/fechas';
import { TIPOS, TIPO_TONE } from '@/lib/bitacora-tipos';

export default function BitacoraDay({ fecha, items }) {
  const tally = TIPOS.map(([key, label]) => [key, label, items.filter(item => item.tipo === key).length]).filter(([, , n]) => n);
  return <section className="grid gap-3" aria-label={diaLargo(fecha)}>
    <header className="flex flex-wrap items-center gap-3 border-b border-border pb-2">
      <h3 className="font-heading text-lg first-letter:uppercase">{diaLargo(fecha)}</h3>
      <span className="text-xs text-muted-foreground">{items.length} {items.length === 1 ? 'registro' : 'registros'}</span>
      <span className="flex flex-wrap gap-1.5">{tally.map(([key, label, n]) => <span key={key} className={`rounded-full border px-2 py-0.5 text-[11px] ${TIPO_TONE[key]}`}>{label} · {n}</span>)}</span>
    </header>
    <ol className="grid gap-3 border-l border-border/70 pl-5">{items.map(item => <BitacoraItem key={item.id} item={item} />)}</ol>
  </section>;
}