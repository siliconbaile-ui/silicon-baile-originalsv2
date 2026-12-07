import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { resolverEvento } from '@/lib/radio-eventos.functions';

export default function EventoResolver({ id }) {
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async e => {
    e.preventDefault(); setSaving(true); setError('');
    try { await resolverEvento({ data: { id, resolucion: texto } }); toast.success('Contingencia resuelta'); await router.invalidate(); }
    catch (err) { setError(err.message || 'No se pudo cerrar la contingencia.'); } finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="mt-2 flex flex-wrap gap-2">
    <input className="sb-input min-w-[14rem] flex-1 text-sm" value={texto} maxLength={600} onChange={e => setTexto(e.target.value)} placeholder="Cómo se recuperó la estación" aria-label="Resolución de la contingencia" />
    <button type="submit" className="sb-primary text-sm" disabled={saving || !texto.trim()}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Marcar resuelta</button>
    {error && <p role="alert" className="w-full text-xs text-destructive">{error}</p>}
  </form>;
}