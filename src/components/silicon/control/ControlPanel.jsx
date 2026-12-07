import { Link } from '@tanstack/react-router';
import { ShieldAlert } from 'lucide-react';
import ControlSummary from '@/components/silicon/control/ControlSummary';
import ControlRow from '@/components/silicon/control/ControlRow';

const rank = { P0: 0, P1: 1, P2: 2, P3: 3 };
export default function ControlPanel({ data, vista }) {
  if (data.forbidden) return <section className="sb-empty flex items-center gap-3"><ShieldAlert className="h-5 w-5 text-primary" />Este panel es solo para administración de SiliconBaile.</section>;
  const items = (vista === 'todos' ? data.items : data.items.filter(item => item.estado === 'bloqueado'))
    .toSorted((a, b) => (rank[a.prioridad] ?? 9) - (rank[b.prioridad] ?? 9) || a.codigo.localeCompare(b.codigo));
  const tab = (to, label, on) => <Link to="/control" search={to} className={`rounded-full border px-4 py-1.5 text-sm ${on ? 'border-primary/70 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}>{label}</Link>;
  return <section className="mx-auto grid max-w-6xl gap-6 pb-10">
    <header>
      <p className="sb-eyebrow">Control interno · inventario real</p>
      <h1 className="sb-h1">Componentes y bloqueos</h1>
      <p className="sb-lead max-w-3xl">Cambia el estado de cada pieza del inventario. Para desbloquear o verificar una pieza hace falta una nota de evidencia, que queda firmada con tu nombre y fecha.</p>
    </header>
    <ControlSummary counts={data.counts} total={data.items.length} />
    <nav className="flex gap-2" aria-label="Vista del inventario">{tab({}, `Bloqueados (${data.counts.bloqueado ?? 0})`, vista !== 'todos')}{tab({ vista: 'todos' }, `Todos (${data.items.length})`, vista === 'todos')}</nav>
    {items.length ? <div className="grid gap-3">{items.map(item => <ControlRow key={`${item.id}-${item.updated_date}`} item={item} />)}</div>
      : <p className="sb-empty">No hay componentes bloqueados. Todo el inventario puede avanzar.</p>}
  </section>;
}