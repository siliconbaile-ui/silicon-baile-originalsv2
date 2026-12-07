import OpsForbidden from '@/components/silicon/radio-ops/OpsForbidden';
import EventoForm from '@/components/silicon/radio-ops/EventoForm';
import EventoRow from '@/components/silicon/radio-ops/EventoRow';

export default function EventosPanel({ data }) {
  if (data.forbidden) return <OpsForbidden />;
  return <div className="grid gap-5">
    <p className="text-sm text-muted-foreground">Emisiones, mantenimientos, verificaciones y contingencias. Una contingencia queda abierta hasta que se documenta cómo se recuperó la estación.</p>
    <EventoForm />
    {data.items.length ? <ol className="grid gap-2">{data.items.map(e => <EventoRow key={`${e.id}-${e.updated_date}`} evento={e} resolver />)}</ol>
      : <p className="sb-empty">Sin eventos registrados todavía.</p>}
  </div>;
}