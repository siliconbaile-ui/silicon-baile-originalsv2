import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { deletePrograma } from '@/lib/radio-programas.functions';
import { MODALIDAD_LABEL, PROGRAMA_DOT, PROGRAMA_ESTADO_LABEL, diasTexto } from '@/lib/radio-constantes';

export default function ProgramaRow({ programa, onEdit }) {
  const router = useRouter();
  const [confirmar, setConfirmar] = useState(false);
  const borrar = async () => { await deletePrograma({ data: { id: programa.id } }); toast.success('Programa eliminado'); await router.invalidate(); };
  const archivos = programa.archivos?.length ?? 0;
  return <article className="sb-surface flex flex-wrap items-center gap-4 p-4">
    <span className={`sb-swatch ${programa.tono || ''}`} aria-hidden="true" />
    <div className="grid min-w-0 flex-1 gap-1">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="font-heading text-xl leading-tight">{programa.nombre}</h2>
        <span className="sb-ctl-state"><i className={`sb-led ${PROGRAMA_DOT[programa.estado]}`} aria-hidden="true" />{PROGRAMA_ESTADO_LABEL[programa.estado]}</span>
      </div>
      <p className="text-sm text-muted-foreground">{diasTexto(programa.dias)} · {programa.hora_inicio}–{programa.hora_fin} · {MODALIDAD_LABEL[programa.modalidad] ?? 'Sin modalidad'}{archivos ? ` · ${archivos} ${archivos === 1 ? 'original' : 'originales'}` : ''}</p>
      {programa.descripcion && <p className="text-sm text-foreground/85">{programa.descripcion}</p>}
    </div>
    <div className="flex gap-2">
      {confirmar
        ? <><button type="button" className="sb-btn text-sm" onClick={() => setConfirmar(false)}>Cancelar</button><button type="button" className="sb-primary text-sm" onClick={borrar}>Eliminar</button></>
        : <><button type="button" className="sb-btn text-sm" onClick={onEdit}><Pencil className="h-4 w-4" />Editar</button><button type="button" className="sb-btn text-sm" aria-label={`Eliminar ${programa.nombre}`} onClick={() => setConfirmar(true)}><Trash2 className="h-4 w-4" /></button></>}
    </div>
  </article>;
}