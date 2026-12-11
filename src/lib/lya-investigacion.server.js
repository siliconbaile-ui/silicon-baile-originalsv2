import { secrets } from 'base44:runtime';
import { esRamaConDatosDePrueba } from './silicon-entorno.server.js';
import { leerReferenciasInvestigacionAura } from './neo4j-aura.server.js';
import { getParallelTask, getParallelTaskResult } from './lya-parallel-task.server.js';

export const VERSION_INVESTIGACION_LYA = 'investigacion-publica-lya-v1';
export const claveParallelLya = () => secrets.get('PARALLEL_API_KEY') || secrets.get('ARALLEL_API_KEY');
export const secretoWebhookParallelLya = () => secrets.get('PARALLEL_WEBHOOK_SECRET');
export const entornoInvestigacionLya = request => esRamaConDatosDePrueba(request) ? 'dev' : null;
export const ahoraInvestigacion = () => new Date().toISOString();

export function urlWebhookParallelLya(request) {
  if (!secretoWebhookParallelLya() || !entornoInvestigacionLya(request)) return null;
  try {
    const origen = new URL(request.url);
    const host = request.headers.get('x-forwarded-host');
    const url = new URL(secrets.get('PARALLEL_TASK_WEBHOOK_URL') || '/api/lya/parallel-webhook',
      host && /^[a-z0-9.-]+$/i.test(host) ? 'https://' + host : origen.origin);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash
      || url.pathname !== '/api/lya/parallel-webhook' || url.search
      || !/^preview(?:-sandbox)?--6b15f1edda67264c4d534193--b-[a-f0-9]+\.base44\.app$/.test(url.hostname)) return null;
    url.searchParams.set('base44_data_env', 'dev');
    return url.href;
  } catch { return null; }
}

export async function referenciasInvestigacionLya(consulta) {
  const lector = [secrets.get('NEO4J_RESEARCH_USERNAME'), secrets.get('NEO4J_RESEARCH_PASSWORD')];
  const [username, password] = lector.every(value => typeof value === 'string' && value.trim())
    ? lector : [secrets.get('NEO4J_USERNAME'), secrets.get('NEO4J_PASSWORD')];
  const referencias = await leerReferenciasInvestigacionAura({
    uri: secrets.get('NEO4J_URI'), database: secrets.get('NEO4J_DATABASE'), username, password,
  }, consulta);
  if (!referencias) return { grafo: 'no_disponible', referencias: [] };
  return { grafo: referencias.length ? 'consultado' : 'sin_referencias', referencias };
}

export function presentarInvestigacion(registro, consentimientoId = null) {
  return {
    id: registro.id, consulta: registro.consulta, estado: registro.estado,
    creada_en: registro.creada_en, grafo: registro.grafo ?? 'no_disponible', resumen: registro.resumen ?? null,
    hallazgos: registro.hallazgos ?? [], fuentes: registro.fuentes ?? [], notificacion: Boolean(registro.notificacion),
    guardada: Boolean(registro.memoria_id && consentimientoId && registro.memoria_consentimiento_id === consentimientoId),
  };
}

export async function buscarInvestigacionLya(tabla, filtro) {
  const [registro] = await tabla.filter(filtro, '-created_date', 1);
  return registro ?? null;
}

export async function conciliarInvestigacionLya(tabla, registro, via, eventoId = null) {
  if (registro.estado !== 'en_curso' || !registro.proveedor_run_id) return registro;
  const runId = registro.proveedor_run_id;
  const clave = claveParallelLya();
  if (!clave) throw new Error('Parallel no está configurado.');
  const status = await getParallelTask({ clave, runId });
  if (status.runId !== runId) throw new Error('Parallel devolvió una investigación distinta.');
  const fase = { completed: 'completada', failed: 'fallida', cancelled: 'cancelada' }[status.estado];
  if (!fase) return registro;
  const cambios = { estado: fase, actualizada_en: ahoraInvestigacion(), finalizada_por: via };
  if (eventoId) cambios.evento_proveedor = eventoId;
  if (fase === 'completada') {
    const detalle = await getParallelTaskResult({ clave, runId });
    if (detalle.runId !== runId || detalle.estado !== 'completed') throw new Error('Parallel aún no confirmó el resultado.');
    Object.assign(cambios, detalle.resultado);
  }
  const filtro = { id: registro.id, user_id: registro.user_id, entorno: registro.entorno, estado: 'en_curso', proveedor_run_id: runId };
  const escritura = await tabla.updateMany(filtro, { $set: cambios });
  return escritura.updated === 1 ? { ...registro, ...cambios } : await buscarInvestigacionLya(tabla, {
    id: registro.id, user_id: registro.user_id, entorno: registro.entorno,
  }) ?? registro;
}
