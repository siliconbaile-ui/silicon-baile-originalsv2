import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { Loader2, Sparkles } from 'lucide-react';
import { borradorPassport } from '@/lib/passport-ia.functions';

// Agent step: reads the public website and proposes the fields. The owner reviews them before saving.
export default function PassportIA({ sitioInicial, onBorrador }) {
  const pedir = useServerFn(borradorPassport);
  const [sitio, setSitio] = useState(sitioInicial || 'https://');
  const [pista, setPista] = useState('');
  const m = useMutation({ mutationFn: () => pedir({ data: { sitio_web: sitio.trim(), pista: pista.trim() || undefined } }), onSuccess: r => r.encontrado && onBorrador({ ...r, sitio_web: sitio.trim() }) });
  const valido = /^https?:\/\/[^\s.]+\.[^\s]+$/.test(sitio.trim());
  return <section className="sb-surface grid gap-3 p-4" aria-labelledby="passport-ia">
    <h3 id="passport-ia" className="sb-h3 flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />Completar con IA desde tu sitio web</h3>
    <p className="sb-note">La IA lee tu sitio y fuentes públicas, y propone los campos. No guarda nada: revisas y corriges antes de guardar.</p>
    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
      <label className="sb-field">Sitio web<input type="url" maxLength={200} value={sitio} onChange={e => setSitio(e.target.value)} /></label>
      <label className="sb-field">Pista opcional<input maxLength={200} placeholder="Ej.: somos de Valparaíso, buscamos pilotos" value={pista} onChange={e => setPista(e.target.value)} /></label>
      <button type="button" className="sb-btn self-end" disabled={!valido || m.isPending} onClick={() => m.mutate()}>{m.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{m.isPending ? 'Investigando…' : 'Proponer borrador'}</button>
    </div>
    <p role="status" className={m.error || m.data?.encontrado === false ? 'text-sm text-destructive' : 'text-sm text-mint'}>
      {m.error ? 'No se pudo investigar el sitio. Intenta de nuevo.' : m.data?.encontrado === false ? 'No encontré información pública de esa empresa. Completa los campos a mano.' : m.data ? 'Borrador cargado en el formulario. Revísalo antes de guardar.' : ''}
    </p>
    {m.data?.fuentes?.length > 0 && <p className="text-xs text-muted-foreground">Fuentes: {m.data.fuentes.map(u => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="mr-2 underline">{new URL(u).hostname}</a>)}</p>}
  </section>;
}