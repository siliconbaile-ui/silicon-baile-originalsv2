import { Link } from '@tanstack/react-router';
import { BookMarked, ShieldAlert } from 'lucide-react';
import { ESTADO_LABEL } from '@/lib/control-estados';
import ControlSummary from '@/components/silicon/control/ControlSummary';
import ControlRow from '@/components/silicon/control/ControlRow';

const rank = { P0: 0, P1: 1, P2: 2, P3: 3 };
export default function ControlPanel({ data, estado }) {
  if (data.forbidden) return <section className="sb-empty flex items-center gap-3"><ShieldAlert className="h-5 w-5 text-primary" />Este panel es solo para administración de SiliconBaile.</section>;
  const items = (estado === 'todos' ? data.items : data.items.filter(item => item.estado === estado))
    .toSorted((a, b) => (rank[a.prioridad] ?? 9) - (rank[b.prioridad] ?? 9) || a.codigo.localeCompare(b.codigo));
  return <section className="mx-auto grid max-w-7xl gap-6 pb-12">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="sb-eyebrow">Control interno · inventario real</p>
        <h1 className="sb-h1">Componentes y bloqueos</h1>
        <p className="sb-lead max-w-3xl">Desbloquear o verificar una pieza exige una nota de evidencia, firmada con tu nombre y la fecha. Cada cambio queda en la bitácora.</p>
      </div>
      <Link to="/control/directorio" className="sb-btn text-sm">Revisar directorio</Link>
      <Link to="/control/podcasts" className="sb-btn text-sm">Producción de capítulos</Link>
      <Link to="/continuidad" hash="bitacora" className="sb-btn text-sm"><BookMarked className="h-4 w-4" />Ver bitácora</Link>
    </header>
    <ControlSummary counts={data.counts} total={data.items.length} active={estado} />
    <h2 className="sb-ctl-label">{estado === 'todos' ? 'Todo el inventario' : ESTADO_LABEL[estado]} · {items.length}</h2>
    {items.length ? <div className="grid gap-3">{items.map(item => <ControlRow key={`${item.id}-${item.updated_date}`} item={item} />)}</div>
      : <p className="sb-empty">{estado === 'bloqueado' ? 'No hay componentes bloqueados. Todo el inventario puede avanzar.' : 'No hay piezas en este estado.'}</p>}
  </section>;
}