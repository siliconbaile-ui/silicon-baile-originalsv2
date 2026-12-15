import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { Download, FileText, Loader2, Video } from 'lucide-react';
import { actaLlamada } from '@/lib/acta.functions';
import { TEXTO_CONSENTIMIENTO_ACTA, VERSION_CONSENTIMIENTO_ACTA } from '@/lib/acta-consentimiento';
import { descargarTexto } from '@/lib/descargar';
import Md from '@/components/silicon/continuity/Md';

// Acta generation is a separate, explicit consent action after the private call.
export default function ActaLlamada({ mensajes }) {
  const [aceptaActa, setAceptaActa] = useState(false);
  const generar = useServerFn(actaLlamada);
  const m = useMutation({
    mutationFn: () => {
      let restante = 60_000;
      const transcripcion = [];
      for (const { quien, texto } of mensajes.slice(-600)) {
        if (!restante) break;
        const parte = texto.slice(0, Math.min(restante, 40_000));
        transcripcion.push({ quien, texto: parte });
        restante -= parte.length;
      }
      return generar({ data: {
        mensajes: transcripcion, consentimiento: { aceptado: true, version: VERSION_CONSENTIMIENTO_ACTA },
      } });
    },
  });
  const nombre = `acta-siliconbaile-${new Date().toISOString().slice(0, 10)}.md`;
  const completa=mensajes.map(m=>(m.quien==='agente'?'Lya':'Participante')+': '+m.texto).join('\n');
  if(mensajes.length>600 || completa.length>60000 || mensajes.some(m=>m.texto.length>40000))return <>
    <p>La conversación supera el límite del acta. Puedes descargarla completa en este dispositivo.</p>
    <button type="button" className="sb-btn" onClick={()=>descargarTexto(completa,'transcripcion-'+nombre)}>Solo transcripción</button>
  </>;
  return <div className="grid gap-3 border-t border-border pt-3">
    {!m.data && <label className="flex items-start gap-2 rounded-md border border-border p-3 text-sm leading-relaxed" htmlFor="acepto-consentimiento-acta">
      <input id="acepto-consentimiento-acta" type="checkbox" checked={aceptaActa} onChange={e => setAceptaActa(e.target.checked)} aria-describedby="consentimiento-acta" />
      <span id="consentimiento-acta">{TEXTO_CONSENTIMIENTO_ACTA}</span>
    </label>}
    <div className="flex flex-wrap gap-2">
      {!m.data && <button type="button" className="sb-primary" onClick={() => m.mutate()} disabled={!aceptaActa || m.isPending}>{m.isPending ? <Loader2 className="animate-spin" /> : <FileText />}{m.isPending ? 'Redactando el acta…' : 'Generar y guardar acta'}</button>}
      {m.data && <button type="button" className="sb-btn" onClick={() => descargarTexto(m.data.acta, nombre)}><Download />Descargar acta</button>}
      {m.data && <Link to="/meeting-studio" className="sb-btn"><Video />Ver en Meeting Studio</Link>}
      <button type="button" className="sb-btn" onClick={() => descargarTexto(mensajes.map(x => `${x.quien === 'agente' ? 'Lya' : 'Tú'}: ${x.texto}`).join('\n\n'), `transcripcion-${nombre}`)}><Download />Solo transcripción</button>
    </div>
    {m.error && <p className="text-sm text-destructive" role="alert">No se pudo redactar el acta. Intenta de nuevo.</p>}
    {m.data && <p className="text-sm text-mint" role="status">Acta y transcripción guardadas en Meeting Studio.</p>}
    {m.data && <div className="max-h-96 overflow-auto rounded-md bg-well p-4 text-sm"><Md>{m.data.acta}</Md></div>}
    {m.data?.tareas?.length > 0 && <section className="grid gap-2" aria-label="Tareas extraídas del acta"><h3 className="sb-h3">Tareas identificadas</h3><ul className="sb-list">{m.data.tareas.map((tarea, i) => <li key={`${i}-${tarea.descripcion}`}><strong>{tarea.descripcion}</strong><p className="sb-note mt-1">{tarea.responsable || 'Responsable por definir'} · {tarea.fecha || 'Fecha por definir'}</p></li>)}</ul></section>}
  </div>;
}
