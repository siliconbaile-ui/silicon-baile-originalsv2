import { secrets } from 'base44:runtime';
import { esRamaConDatosDePrueba } from './silicon-entorno.server.js';
import { leerReferenciasInvestigacionAura } from './neo4j-aura.server.js';
import { VERSION_INVESTIGACION_LYA } from './lya-investigacion.js';

export const ahoraInvestigacion = () => new Date().toISOString();

export function entornoInvestigacionLya(request) {
  if (esRamaConDatosDePrueba(request)) return 'dev';
  if (request.headers.get('base44-app-id') !== '6b15f1edda67264c4d534193' || request.headers.get('x-data-env') === 'dev'
    || new URL(request.url).hostname !== 'siliconbaileoriginals.base44.app' || secrets.get('LYA_TASK_PRODUCTION') !== 'true') return null;
  return 'prod';
}

export async function referenciasInvestigacionLya(consulta, entorno) {
  const lector = [secrets.get('NEO4J_RESEARCH_USERNAME'), secrets.get('NEO4J_RESEARCH_PASSWORD')];
  const dedicada = lector.every(value => typeof value === 'string' && value.trim());
  if (entorno !== 'dev' && !dedicada) return { grafo: 'no_disponible', referencias: [] };
  const [username, password] = dedicada ? lector : [secrets.get('NEO4J_USERNAME'), secrets.get('NEO4J_PASSWORD')];
  const referencias = await leerReferenciasInvestigacionAura({
    uri: secrets.get('NEO4J_URI'), database: secrets.get('NEO4J_DATABASE'), username, password,
  }, consulta);
  if (!referencias) return { grafo: 'no_disponible', referencias: [] };
  return { grafo: referencias.length ? 'consultado' : 'sin_referencias', referencias };
}

export function presentarInvestigacion(registro, consentimientoId = null) {
  const activa = ['iniciando', 'en_curso'].includes(registro.estado);
  const antigua = registro.version_autorizacion !== VERSION_INVESTIGACION_LYA;
  const interrumpida = activa && (antigua || Date.now() - (Date.parse(registro.creada_en) || 0) > 90_000);
  const estado = interrumpida ? 'interrumpida' : registro.estado;
  return {
    id: registro.id, consulta: registro.consulta, estado,
    creada_en: registro.creada_en, grafo: registro.grafo ?? 'no_disponible', resumen: registro.resumen ?? null,
    hallazgos: registro.hallazgos ?? [], fuentes: registro.fuentes ?? [],
    guardada: Boolean(registro.memoria_id && consentimientoId && registro.memoria_consentimiento_id === consentimientoId),
  };
}

export async function buscarInvestigacionLya(tabla, filtro) {
  const [registro] = await tabla.filter(filtro, '-created_date', 1);
  return registro ?? null;
}
