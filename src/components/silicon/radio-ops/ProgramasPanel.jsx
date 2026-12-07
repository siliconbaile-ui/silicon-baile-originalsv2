import { useState } from 'react';
import { Plus } from 'lucide-react';
import OpsForbidden from '@/components/silicon/radio-ops/OpsForbidden';
import ProgramaForm from '@/components/silicon/radio-ops/ProgramaForm';
import ProgramaRow from '@/components/silicon/radio-ops/ProgramaRow';

export default function ProgramasPanel({ data }) {
  const [editando, setEditando] = useState(null);
  if (data.forbidden) return <OpsForbidden />;
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="max-w-3xl text-sm text-muted-foreground">Horario de Chile (America/Santiago). Los programas publicados forman la parrilla pública y no pueden cruzarse entre sí.</p>
      {!editando && <button type="button" className="sb-primary text-sm" onClick={() => setEditando('nuevo')}><Plus className="h-4 w-4" />Nuevo programa</button>}
    </div>
    {editando && <ProgramaForm key={editando === 'nuevo' ? 'nuevo' : editando.id} programa={editando === 'nuevo' ? null : editando} archivos={data.archivos} onDone={() => setEditando(null)} />}
    {data.items.length ? <div className="grid gap-2">{data.items.map(p => <ProgramaRow key={`${p.id}-${p.updated_date}`} programa={p} onEdit={() => setEditando(p)} />)}</div>
      : <p className="sb-empty">Aún no hay programas. Crea el primero para formar la parrilla.</p>}
  </div>;
}