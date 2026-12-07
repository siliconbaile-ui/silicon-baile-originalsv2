import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { ChevronDown, Download, Loader2, Trash2 } from 'lucide-react';
import { borrarActa } from '@/lib/acta.functions';
import { descargarTexto } from '@/lib/descargar';
import Md from '@/components/silicon/continuity/Md';

const fecha = iso => new Date(iso).toLocaleString('es-CL', { timeZone: 'America/Santiago', dateStyle: 'medium', timeStyle: 'short' });

export default function ActaCard({ acta }) {
  const [abierta, setAbierta] = useState(false);
  const router = useRouter();
  const borrar = useServerFn(borrarActa);
  const m = useMutation({ mutationFn: () => borrar({ data: { id: acta.id } }), onSuccess: () => router.invalidate() });
  const completo = `${acta.acta}\n\n---\n\n## Transcripción completa\n\n${acta.transcripcion || ''}`;
  return <article className="sb-surface grid gap-3 p-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0"><h2 className="sb-h3">{acta.titulo}</h2>
        <p className="text-xs text-muted-foreground">{fecha(acta.momento)} · {acta.participante} · {acta.turnos || 0} intervenciones</p></div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="sb-btn" onClick={() => setAbierta(v => !v)} aria-expanded={abierta}><ChevronDown className={abierta ? 'rotate-180' : ''} />{abierta ? 'Ocultar' : 'Ver acta'}</button>
        <button type="button" className="sb-btn" onClick={() => descargarTexto(completo, `acta-${acta.momento.slice(0, 10)}.md`)}><Download />Descargar</button>
        <button type="button" className="sb-btn" onClick={() => window.confirm('¿Borrar esta acta?') && m.mutate()} disabled={m.isPending} aria-label="Borrar acta">{m.isPending ? <Loader2 className="animate-spin" /> : <Trash2 />}</button>
      </div>
    </div>
    {abierta && <div className="max-h-[32rem] overflow-auto rounded-md bg-well p-4"><Md>{acta.acta}</Md></div>}
  </article>;
}