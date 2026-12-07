import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { updateComponente } from '@/lib/control.functions';
import { ESTADOS, ESTADO_DOT, ESTADO_LABEL } from '@/lib/control-estados';

export default function StatusEditor({ item }) {
  const router = useRouter();
  const save = useServerFn(updateComponente);
  const [estado, setEstado] = useState(item.estado);
  const [bloqueo, setBloqueo] = useState(item.bloqueo || '');
  const [nota, setNota] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const changed = estado !== item.estado;
  const editing = changed || noteOpen;
  const needsNote = (item.estado === 'bloqueado' && estado !== 'bloqueado') || (estado === 'verificado' && item.estado !== 'verificado');
  const reset = () => { setEstado(item.estado); setBloqueo(item.bloqueo || ''); setNota(''); setNoteOpen(false); setError(''); };
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await save({ data: { id: item.id, estado, bloqueo, nota } });
      toast.success(`${item.nombre}: ${ESTADO_LABEL[estado]}`);
      await router.invalidate();
    } catch (err) { setError(err.message || 'No se pudo guardar el cambio.'); } finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="sb-ctl-editor">
    <p className="sb-ctl-label">Cambiar estado</p>
    <div className="sb-seg" role="radiogroup" aria-label={`Estado de ${item.nombre}`}>
      {ESTADOS.map(([key, label]) => <button key={key} type="button" role="radio" aria-checked={estado === key} onClick={() => { setEstado(key); setError(''); }}>
        <i className={`sb-led ${ESTADO_DOT[key]}`} aria-hidden="true" />{label}
      </button>)}
    </div>
    {estado === 'bloqueado' && editing && <input className="sb-input text-sm" value={bloqueo} maxLength={400} onChange={e => setBloqueo(e.target.value)} placeholder="Motivo del bloqueo" aria-label="Motivo del bloqueo" />}
    {editing ? <textarea className="sb-input min-h-16 text-sm" value={nota} maxLength={400} onChange={e => setNota(e.target.value)} aria-label="Nota de evidencia"
      placeholder={needsNote ? 'Evidencia obligatoria: qué se verificó y dónde consta' : 'Nota de evidencia (opcional)'} />
      : <button type="button" className="sb-ctl-link" onClick={() => setNoteOpen(true)}>Añadir nota de evidencia</button>}
    {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
    {editing && <div className="flex justify-end gap-2">
      <button type="button" className="sb-btn text-sm" onClick={reset}>Descartar</button>
      <button type="submit" className="sb-primary text-sm" disabled={saving || (needsNote && !nota.trim()) || (!changed && !nota.trim() && bloqueo === (item.bloqueo || ''))}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}{needsNote ? 'Guardar con evidencia' : 'Guardar'}
      </button>
    </div>}
  </form>;
}