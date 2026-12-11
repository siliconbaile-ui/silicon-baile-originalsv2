import { VERSION_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT } from './agent-connect-consentimiento.js';

export const SALA_AGENT_CONNECT = 'startup-network-2027';
export const FINALIDAD_APORTE = 'compartir_mensaje_agent_connect';
export const sesionAgentConnectAura = datosDePrueba => datosDePrueba ? `${SALA_AGENT_CONNECT}-pruebas` : SALA_AGENT_CONNECT;

export async function aportesConsentidos(entities, mensajes) {
  const ids = mensajes.map(mensaje => mensaje.consentimiento_id).filter(Boolean);
  if (!ids.length) return [];
  const consentimientos = await entities.ConsentimientoAgentConnect.filter({
    id: { $in: ids }, finalidad: FINALIDAD_APORTE, aceptado: true,
    version: VERSION_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT,
  }, null, ids.length, 0, ['id', 'mensaje_id', 'user_id', 'passport_id']);
  const porId = new Map(consentimientos.map(c => [c.id, c]));
  return mensajes.filter(mensaje => {
    const consentimiento = porId.get(mensaje.consentimiento_id);
    return consentimiento?.mensaje_id === mensaje.mensaje_id
      && consentimiento.user_id === mensaje.user_id && consentimiento.passport_id === mensaje.passport_id;
  });
}

export async function filtrarMensajesAgentConnectPublicados(entities, mensajes) {
  if (!mensajes.length) return [];
  const publicados = await entities.MensajeAgentConnect.filter({
    sala_id: SALA_AGENT_CONNECT, mensaje_id: { $in: mensajes.map(m => m.id) }, estado_publicacion: 'publicado',
  }, '-momento', 40);
  const validos = await aportesConsentidos(entities, publicados);
  const porId = new Map(validos.map(m => [m.mensaje_id, m]));
  return mensajes.flatMap(({ id, userId }) => {
    const registro = porId.get(id);
    if (!registro || registro.user_id !== userId || !registro.texto?.trim() || !registro.startup?.trim()) return [];
    return [{
      id, startup: registro.startup.slice(0, 120), sector: (registro.sector || '').slice(0, 80),
      interes: (registro.interes || '').replace(/\s+/g, ' ').trim().slice(0, 240),
      texto: registro.texto.replace(/\s+/g, ' ').trim().slice(0, 500), momento: registro.momento,
    }];
  }).slice(0, 6);
}

export async function prepararAportesAgentConnect({ permitido, leer, entities, sesion }) {
  if (!permitido) return [];
  try {
    const mensajes = await leer(sesion);
    return Array.isArray(mensajes) ? await filtrarMensajesAgentConnectPublicados(entities, mensajes) : null;
  } catch {
    return null;
  }
}

export async function conciliarRetiroAporte(tabla, mensaje, { borrar, reintentar = false, ahora = () => new Date().toISOString() }) {
  if (mensaje.estado_publicacion === 'borrado') return { borrado: true, id: mensaje.mensaje_id };
  if (mensaje.estado_publicacion === 'pendiente' || (reintentar && mensaje.estado_publicacion !== 'borrado_pendiente')) {
    return { borrado: false, id: mensaje.mensaje_id };
  }
  const filtro = { id: mensaje.id, user_id: mensaje.user_id, estado_publicacion: mensaje.estado_publicacion };
  if (mensaje.estado_publicacion !== 'borrado_pendiente' || mensaje.texto) {
    const oculto = await tabla.updateMany(filtro, { $set: {
      estado_publicacion: 'borrado_pendiente', texto: '',
    } });
    if (oculto.updated !== 1) {
      const [actual] = await tabla.filter({ id: mensaje.id, user_id: mensaje.user_id }, null, 1);
      return { borrado: actual?.estado_publicacion === 'borrado', id: mensaje.mensaje_id };
    }
  }
  if (!await borrar().catch(() => false)) return { borrado: false, id: mensaje.mensaje_id };
  await tabla.updateMany({ ...filtro, estado_publicacion: 'borrado_pendiente' }, { $set: {
    estado_publicacion: 'borrado', borrado_en: ahora(),
  } });
  return { borrado: true, id: mensaje.mensaje_id };
}
