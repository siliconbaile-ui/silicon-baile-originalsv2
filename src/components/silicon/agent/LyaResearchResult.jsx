import { ArrowLeft, ExternalLink, Loader2 } from 'lucide-react';
import LyaResearchMemory from '@/components/silicon/agent/LyaResearchMemory';

const ESTADO = { interrumpida: 'Interrumpida', iniciando: 'Iniciando', en_curso: 'En curso', completada: 'Completada', fallida: 'Fallida', cancelada: 'Cancelada' };
const GRAFO = { consultado: 'Contexto público consultado en Neo4j.', sin_referencias: 'Neo4j no encontró referencias públicas para este tema.', no_disponible: 'Neo4j no estaba disponible para esta investigación.' };

export const estadoInvestigacion = estado => ESTADO[estado] || 'Pendiente';

function urlPublica(valor) {
  if (typeof valor !== 'string') return null;
  try {
    const url = new URL(valor);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}

export default function LyaResearchResult({ investigacion, seguimiento, volver, memoria, guardar, cerrar }) {
  const fuentes = (investigacion.fuentes || []).map(fuente => ({ ...fuente, url: urlPublica(fuente.url) })).filter(fuente => fuente.url);
  const activa = investigacion.estado === 'iniciando' || investigacion.estado === 'en_curso';
  return <article className="grid gap-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <button type="button" className="sb-small-btn" onClick={volver}><ArrowLeft aria-hidden="true" />Investigaciones</button>
      <span className="sb-chip" role="status">{estadoInvestigacion(investigacion.estado)}</span>
    </div>
    <h3 className="sb-h3 [overflow-wrap:anywhere]">{investigacion.consulta}</h3>
    {GRAFO[investigacion.grafo] && <p className="sb-note">{GRAFO[investigacion.grafo]}</p>}
    {activa && <>
      <p className="sb-note">Puedes cerrar esta ventana y volver cuando quieras. La investigación seguirá en curso.</p>
      {seguimiento.isError && <p role="alert" className="text-sm text-destructive">No pudimos actualizar el estado. Puedes reintentar.</p>}
      <button type="button" className="sb-small-btn justify-self-start" disabled={seguimiento.isFetching}
        onClick={() => seguimiento.refetch()}>{seguimiento.isFetching && <Loader2 aria-hidden="true" className="animate-spin" />}Actualizar estado</button>
    </>}
    {investigacion.estado === 'interrumpida' && <p className="sb-note">La búsqueda quedó sin informe. Puedes iniciar otra desde Investigaciones.</p>}
    {investigacion.estado === 'fallida' && <p className="sb-note">No se obtuvieron fuentes para esta investigación. Puedes iniciar otra con un tema más específico.</p>}
    {investigacion.estado === 'completada' && <>
      <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{investigacion.resumen || 'No se recibió un resumen.'}</p>
      {fuentes.length > 0 && <section className="grid gap-2" aria-label="Fuentes públicas">
        <h4 className="sb-room-kicker">Fuentes públicas</h4>
        <ul className="grid gap-2 text-sm">{fuentes.map(({ url, titulo, campos }, i) => <li key={url + i}>
          <a className="inline-flex items-baseline gap-1.5 text-primary underline underline-offset-2 [overflow-wrap:anywhere]"
            href={url} target="_blank" rel="noreferrer noopener"><span aria-hidden="true">[{i + 1}]</span>{titulo || new URL(url).hostname}<ExternalLink aria-hidden="true" className="h-3 w-3 shrink-0" /></a>
          {['ElevenLabs', 'MediaWiki'].includes(campos?.[0]) && <small className="sb-note block">Extracto leído con {campos[0]}</small>}
        </li>)}</ul>
      </section>}
      <LyaResearchMemory key={investigacion.id} {...{ investigacion, memoria, guardar, cerrar }} />
    </>}
  </article>;
}
