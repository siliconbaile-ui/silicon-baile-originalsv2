import { secrets } from 'base44:runtime';
import { leerMensajesAgentConnectAura } from '@/lib/neo4j-aura.server';

export const SALA_AGENT_CONNECT = 'startup-network-2027';

export const credencialesAgentConnect = () => ({
  uri: secrets.get('NEO4J_URI'),
  database: secrets.get('NEO4J_DATABASE'),
  username: secrets.get('NEO4J_USERNAME'),
  password: secrets.get('NEO4J_PASSWORD'),
});

export const neo4jAgentConnectConfigurado = credentials => Object.values(credentials || {}).every(value => typeof value === 'string' && value.trim());

export async function elegibilidadAgentConnect(context) {
  if (context.user?.role === 'admin') return { elegible: true, moderador: true, estado: 'moderador' };
  const entities = context.getBase44().asServiceRole.entities;
  const [passport] = await entities.StartupPassport.filter({ created_by_id: context.user.id }, '-updated_date', 1);
  if (!passport) return { elegible: false, moderador: false, estado: 'sin_passport' };
  const [ficha] = await entities.FichaDirectorio.filter({ passport_id: passport.id, owner_id: context.user.id, estado: 'publicada' }, '-aprobada_en', 1);
  if (!ficha) return { elegible: false, moderador: false, estado: 'sin_ficha_publicada' };
  if (passport.updated_date && ficha.aprobada_en && passport.updated_date > ficha.aprobada_en) {
    return { elegible: false, moderador: false, estado: 'ficha_desactualizada' };
  }
  return { elegible: true, moderador: false, estado: 'aprobado', passport, ficha };
}

export async function filtrarMensajesAgentConnectPublicados(entities, mensajes) {
  if (!Array.isArray(mensajes) || !mensajes.length) return [];
  const ids = mensajes.map(mensaje => mensaje.id);
  const publicados = await entities.MensajeAgentConnect.filter({
    sala_id: SALA_AGENT_CONNECT,
    mensaje_id: { $in: ids },
    estado_publicacion: 'publicado',
  }, '-momento', 40);
  const permitidos = new Set(publicados.map(mensaje => mensaje.mensaje_id));
  return mensajes.filter(mensaje => permitidos.has(mensaje.id)).slice(0, 6);
}

export async function contextoAgentConnectParaLya(context, credentials) {
  const elegibilidad = await elegibilidadAgentConnect(context);
  if (!elegibilidad.elegible) return [];
  const grafo = await leerMensajesAgentConnectAura(credentials, SALA_AGENT_CONNECT, 40);
  if (!Array.isArray(grafo)) return null;
  return filtrarMensajesAgentConnectPublicados(context.getBase44().asServiceRole.entities, grafo);
}
