import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { Download, FileText, Loader2 } from 'lucide-react';
import { actaLlamada } from '@/lib/acta.functions';
import Md from '@/components/silicon/continuity/Md';

const descargar = (texto, nombre) => {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = nombre; a.click(); URL.revokeObjectURL(url);
};

// After the call: an AI meeting record (summary, campaigns, draft agreements, next steps) plus the full transcript.
export default function ActaLlamada({ mensajes }) {
  const generar = useServerFn(actaLlamada);
  const m = useMutation({ mutationFn: () => generar({ data: { mensajes: mensajes.slice(-600) } }) });
  const nombre = `acta-siliconbaile-${new Date().toISOString().slice(0, 10)}.md`;
  return <div className="grid gap-3 border-t border-border pt-3">
    <div className="flex flex-wrap gap-2">
      <button type="button" className="sb-primary" onClick={() => m.mutate()} disabled={m.isPending}>{m.isPending ? <Loader2 className="animate-spin" /> : <FileText />}{m.isPending ? 'Redactando el acta…' : m.data ? 'Rehacer acta' : 'Generar acta de la reunión'}</button>
      {m.data && <button type="button" className="sb-btn" onClick={() => descargar(m.data.acta, nombre)}><Download />Descargar acta</button>}
      <button type="button" className="sb-btn" onClick={() => descargar(mensajes.map(x => `${x.quien === 'agente' ? 'Lya' : 'Tú'}: ${x.texto}`).join('\n\n'), `transcripcion-${nombre}`)}><Download />Solo transcripción</button>
    </div>
    {m.error && <p className="text-sm text-destructive" role="alert">No se pudo redactar el acta. Intenta de nuevo.</p>}
    {m.data && <div className="max-h-96 overflow-auto rounded-md bg-well p-4 text-sm"><Md>{m.data.acta}</Md></div>}
  </div>;
}