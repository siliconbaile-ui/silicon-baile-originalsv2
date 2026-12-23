import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { Loader2, Music4, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { exportarOriginalesElevenLabs, importarMusicaElevenLabs, listMusicaElevenLabs } from '@/lib/musica.functions';

const LOTE = 1;
const fecha = unix => new Date(unix * 1000).toLocaleDateString('es-CL', { timeZone: 'America/Santiago' });

export default function MusicaImport() {
  const router = useRouter();
  const [sel, setSel] = useState([]);
  const [error, setError] = useState('');
  const [avance, setAvance] = useState('');
  const lista = useQuery({ queryKey: ['musica-elevencreative'], queryFn: () => listMusicaElevenLabs() });
  const items = lista.data?.items ?? [];
  const pendientes = items.filter(i => !i.importado && i.disponible);
  const exportar = useMutation({ mutationFn: () => exportarOriginalesElevenLabs(), onSuccess: data => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'silicon-originales-importacion-privada.json'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, onError: e => setError(e.message || 'No se pudo preparar el manifiesto.') });
  const alternar = id => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));

  const traer = useMutation({
    mutationFn: async ids => {
      const importados = []; const errores = []; let omitidos = 0;
      for (let i = 0; i < ids.length; i += LOTE) {
        setAvance(`${Math.min(i + LOTE, ids.length)} de ${ids.length}`);
        const r = await importarMusicaElevenLabs({ data: { ids: ids.slice(i, i + LOTE) } });
        importados.push(...r.importados); omitidos += r.omitidos.length; errores.push(...r.errores);
      }
      return { importados, omitidos, errores };
    },
    onSuccess: async r => {
      setAvance(''); setSel([]); setError(r.errores.join(' '));
      if (r.importados.length) toast.success(`${r.importados.length} originales en la biblioteca privada.`);
      else toast.info('No había pistas nuevas que traer.');
      await router.invalidate();
      await lista.refetch();
    },
    onError: e => { setAvance(''); setError(e.message || 'No se pudo traer la música.'); },
  });

  if (lista.data?.forbidden) return null;
  if (lista.data?.soloRevision) return <p className="sb-note">Activa los datos de prueba en la rama para importar originales.</p>;
  if (lista.data?.sinClave) return <p className="sb-empty">Falta la clave de ElevenLabs para leer la cuenta de ElevenCreative.</p>;

  return <section className="sb-ctl-editor gap-3 p-4" aria-labelledby="musica-elevencreative">
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="musica-elevencreative" className="sb-ctl-label flex items-center gap-2"><Music4 className="h-4 w-4" />Originales de ElevenLabs</h2>
      <p className="text-xs text-muted-foreground">Audio y vídeo privados, sin regenerar. La música y los pódcast entran al banco DJ de revisión. Las referencias quedan separadas.</p>
      <button className="sb-btn text-sm" disabled={exportar.isPending} onClick={() => exportar.mutate()}>Preparar importación nativa</button>
    </div>
    {lista.isError ? <p role="alert">No pudimos leer los originales. <button className="sb-btn" onClick={() => lista.refetch()}>Reintentar</button></p> : lista.isLoading ? <p className="sb-note flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Leyendo la cuenta de ElevenCreative…</p>
      : !items.length ? <p className="sb-note">La cuenta no tiene audio generado todavía.</p>
        : <>
          <div className="grid max-h-72 gap-2 overflow-auto pr-1">
            {items.map(i => <label key={i.id} className={`flex items-center gap-3 rounded-md border border-border/60 px-3 py-2 text-sm ${i.importado ? 'opacity-45' : 'cursor-pointer'}`}>
              <input type="checkbox" disabled={i.importado || !i.disponible || traer.isPending} checked={sel.includes(i.id)} onChange={() => alternar(i.id)} />
              <span className="min-w-0 flex-1"><span className="block truncate">{i.titulo}</span><span className="block truncate text-xs text-muted-foreground">{i.nombre} · {fecha(i.creado)}</span></span>
              <span className="sb-chip">{i.importado ? 'Ya está' : !i.disponible ? 'Sin original descargable' : i.tipo}</span>
            </label>)}
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <button type="button" className="sb-btn text-sm" disabled={!pendientes.length || traer.isPending} onClick={() => setSel(pendientes.map(i => i.id))}><Sparkles className="h-4 w-4" />Elegir las {pendientes.length} pendientes</button>
            <button type="button" className="sb-primary text-sm" disabled={!sel.length || traer.isPending} onClick={() => traer.mutate(sel)}>
              {traer.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Music4 className="h-4 w-4" />}Traer {sel.length || ''}
            </button>
            {avance && <span className="text-xs text-muted-foreground" aria-live="polite">Trayendo {avance}…</span>}
          </div>
        </>}
  </section>;
}

