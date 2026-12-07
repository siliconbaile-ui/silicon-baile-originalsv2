import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { updateComponente } from '@/lib/control.functions';
import { ESTADOS, ESTADO_LABEL } from '@/lib/control-estados';

export default function StatusEditor({ item }) {
  const router = useRouter();
  const save = useServerFn(updateComponente);
  const [estado, setEstado] = useState(item.estado);
  const [bloqueo, setBloqueo] = useState(item.bloqueo || '');
  const [nota, setNota] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const needsNote = (item.estado === 'bloqueado' && estado !== 'bloqueado') || (estado === 'verificado' && item.estado !== 'verificado');
  const dirty = estado !== item.estado || (estado === 'bloqueado' && bloqueo !== (item.bloqueo || '')) || nota.trim();
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError('');
    try {
      await save({ data: { id: item.id, estado, bloqueo, nota } });
      toast.success(`${item.nombre}: ${ESTADO_LABEL[estado]}`);
      await router.invalidate();
    } catch (err) { setError(err.message || 'No se pudo guardar el cambio.'); } finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="grid content-start gap-2 rounded-lg border border-border bg-well/60 p-3">
    <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={`Estado de ${item.nombre}`}>
      {ESTADOS.map(([key, label]) => <button key={key} type="button" role="radio" aria-checked={estado === key} onClick={() => setEstado(key)}
        className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${estado === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:border-primary/60 hover:text-foreground'}`}>{label}</button>)}
    </div>
    {estado === 'bloqueado' && <input className="sb-input text-sm" value={bloqueo} maxLength={400} onChange={e => setBloqueo(e.target.value)} placeholder="Motivo del bloqueo" aria-label="Motivo del bloqueo" />}
    <textarea className="sb-input min-h-16 text-sm" value={nota} maxLength={400} onChange={e => setNota(e.target.value)} aria-label="Nota de evidencia"
      placeholder={needsNote ? 'Evidencia obligatoria: qué se verificó y dónde consta' : 'Nota de evidencia (opcional)'} />
    {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
    <button type="submit" className="sb-primary justify-self-end text-sm" disabled={!dirty || saving || (needsNote && !nota.trim())}>
      {saving && <Loader2 className="h-4 w-4 animate-spin" />}Guardar estado
    </button>
  </form>;
}