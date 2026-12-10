import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, Loader2, PencilLine } from 'lucide-react';
import { revisarVersion } from '@/lib/podcast.functions';

export default function RevisionForm({ capitulo, onDone }) {
  const send = useServerFn(revisarVersion);
  const [comentario, setComentario] = useState('');
  const mutation = useMutation({ mutationFn: decision => send({ data: { id: capitulo.id, version: capitulo.version, revision: capitulo.updated_date, decision, comentario } }), onSuccess: onDone });
  const busy = d => mutation.isPending && mutation.variables === d;
  return <div className="grid gap-2 border-t border-border pt-3">
    <p className="text-sm">Escucha la versión y lee el guion. Al aprobarla autorizas su publicación tal como está.</p>
    <label className="sb-field">Comentario (obligatorio para pedir cambios)<textarea rows={2} maxLength={800} value={comentario} onChange={e => setComentario(e.target.value)} /></label>
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className="sb-primary" disabled={mutation.isPending || !capitulo.archivo} onClick={() => mutation.mutate('aprobado')}>{busy('aprobado') ? <Loader2 className="animate-spin" /> : <Check />}Aprobar esta versión</button>
      <button type="button" className="sb-small-btn" disabled={mutation.isPending || !comentario.trim()} onClick={() => mutation.mutate('cambios_pedidos')}>{busy('cambios_pedidos') ? <Loader2 className="animate-spin" /> : <PencilLine />}Pedir cambios</button>
    </div>
  </div>;
}