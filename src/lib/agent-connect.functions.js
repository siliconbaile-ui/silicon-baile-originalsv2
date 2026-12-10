import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin } from '@/lib/admin.server';
import {
  borrarMensajeAgentConnectAura, crearMensajeAgentConnectAura,
} from '@/lib/neo4j-aura.server';
import {
  SALA_AGENT_CONNECT, contextoAgentConnectParaLya, credencialesAgentConnect,
  elegibilidadAgentConnect, neo4jAgentConnectConfigurado,
} from '@/lib/agent-connect.server';
import {
  TEXTO_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT, VERSION_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT,
} from '@/lib/agent-connect-consentimiento';

const error404 = error => error?.status === 404 ? null : Promise.reject(error);
const estadosCola = { $in: ['pendiente', 'en_turno'] };
const credentialOrNull = () => {
  const credentials = credencialesAgentConnect();
  return neo4jAgentConnectConfigurado(credentials) ? credentials : null;
};

export const obtenerSalaAgentConnect = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const elegibilidad = await elegibilidadAgentConnect(context);
  const entities = context.getBase44().asServiceRole.entities;
  const pendientes = await entities.MensajeAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, user_id: context.user.id, estado_publicacion: 'borrado_pendiente' }, '-momento', 20);
  if (!elegibilidad.elegible) return {
    elegibilidad: elegibilidad.estado, moderador: false, turnos: [], mensajes: [],
    miTurno: null, turnoActivo: null, borradoPendiente: pendientes.length,
    pendientesBorrado: pendientes.map(mensaje => mensaje.mensaje_id),
  };
  const [turnos, mensajes] = await Promise.all([
    entities.TurnoAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, estado: estadosCola }, 'momento', 50),
    entities.MensajeAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, estado_publicacion: 'publicado' }, '-momento', 50),
  ]);
  return {
    elegibilidad: elegibilidad.estado,
    moderador: elegibilidad.moderador,
    miTurno: turnos.find(turno => turno.user_id === context.user.id)?.turno_id ?? null,
    turnoActivo: turnos.find(turno => turno.estado === 'en_turno')?.turno_id ?? null,
    turnos: turnos.map(turno => ({
      id: turno.turno_id, startup: turno.startup, sector: turno.sector || '', etapa: turno.etapa || '',
      interes: turno.interes || '', estado: turno.estado, momento: turno.momento,
    })),
    mensajes: mensajes.reverse().map(mensaje => ({
      id: mensaje.mensaje_id, turno_id: mensaje.turno_id, propio: mensaje.user_id === context.user.id,
      startup: mensaje.startup, sector: mensaje.sector || '', texto: mensaje.texto, momento: mensaje.momento,
    })),
    borradoPendiente: pendientes.length,
    pendientesBorrado: pendientes.map(mensaje => mensaje.mensaje_id),
  };
});

export const solicitarTurnoAgentConnect = createServerFn({ method: 'POST' }).middleware([requireUser]).handler(async ({ context }) => {
  const acceso = await elegibilidadAgentConnect(context);
  if (!acceso.elegible) throw new Error('Agent Connect requiere una ficha del Startup Passport aprobada y vigente en el directorio.');
  if (acceso.moderador) throw new Error('La administración modera la cola y no solicita turno de participante.');
  const entities = context.getBase44().asServiceRole.entities;
  const existentes = await entities.TurnoAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, user_id: context.user.id, estado: estadosCola }, '-momento', 1);
  if (existentes.length) return { id: existentes[0].turno_id, estado: existentes[0].estado };
  const turnoId = crypto.randomUUID();
  const turno = await entities.TurnoAgentConnect.create({
    sala_id: SALA_AGENT_CONNECT, turno_id: turnoId, passport_id: acceso.passport.id,
    user_id: context.user.id, startup: acceso.passport.nombre,
    sector: acceso.passport.sector || '', etapa: acceso.passport.etapa || '',
    interes: acceso.passport.busca || '', estado: 'pendiente', momento: new Date().toISOString(),
  });
  return { id: turno.turno_id || turnoId, estado: turno.estado };
});

export const retirarTurnoAgentConnect = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const entity = context.getBase44().asServiceRole.entities.TurnoAgentConnect;
    const [turno] = await entity.filter({ sala_id: SALA_AGENT_CONNECT, turno_id: data.id, user_id: context.user.id }, '-momento', 1);
    if (!turno || turno.estado !== 'pendiente') throw new Error('Solo puedes retirar tu turno pendiente.');
    await entity.update(turno.id, { estado: 'retirado', finalizado_en: new Date().toISOString() });
    return { id: data.id };
  });

export const moderarTurnoAgentConnect = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().uuid(), decision: z.enum(['conceder', 'finalizar', 'retirar']) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const entities = context.getBase44().asServiceRole.entities;
    const [turno] = await entities.TurnoAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, turno_id: data.id }, '-momento', 1);
    if (!turno) throw new Error('No encontramos ese turno de Agent Connect.');
    const momento = new Date().toISOString();
    if (data.decision === 'conceder') {
      if (turno.estado !== 'pendiente') throw new Error('Ese turno ya no está pendiente.');
      const passport = await entities.StartupPassport.get(turno.passport_id).catch(error404);
      const [ficha] = passport ? await entities.FichaDirectorio.filter({ passport_id: passport.id, owner_id: turno.user_id, estado: 'publicada' }, '-aprobada_en', 1) : [];
      if (!passport || !ficha || (passport.updated_date && ficha.aprobada_en && passport.updated_date > ficha.aprobada_en)) {
        throw new Error('La ficha cambió desde que pidió el turno; debe volver a revisión antes de entrar a la cola.');
      }
      const activos = await entities.TurnoAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, estado: 'en_turno' }, '-momento', 1);
      if (activos.length) throw new Error('Finaliza el turno activo antes de conceder el siguiente.');
      await entities.TurnoAgentConnect.update(turno.id, { estado: 'en_turno', iniciado_en: momento, moderado_por: context.user.id });
    } else {
      const estadoRequerido = data.decision === 'finalizar' ? 'en_turno' : 'pendiente';
      if (turno.estado !== estadoRequerido) throw new Error('Ese turno ya no admite esta acción.');
      await entities.TurnoAgentConnect.update(turno.id, {
        estado: data.decision === 'finalizar' ? 'completado' : 'retirado', finalizado_en: momento, moderado_por: context.user.id,
      });
    }
    return { id: data.id };
  });

export const publicarMensajeAgentConnect = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({
    turno_id: z.string().uuid(), texto: z.string().trim().min(1).max(500), aceptado: z.literal(true),
    version: z.literal(VERSION_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT),
  }))
  .handler(async ({ data, context }) => {
    const acceso = await elegibilidadAgentConnect(context);
    if (!acceso.elegible || acceso.moderador) throw new Error('Solo un titular con ficha aprobada puede participar en un turno.');
    const entities = context.getBase44().asServiceRole.entities;
    const [turno] = await entities.TurnoAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, turno_id: data.turno_id, user_id: context.user.id }, '-momento', 1);
    if (!turno || turno.estado !== 'en_turno' || turno.passport_id !== acceso.passport.id) throw new Error('La moderación debe concederte el turno antes de enviar texto.');
    if (await entities.MensajeAgentConnect.count({ turno_id: turno.turno_id, estado_publicacion: 'publicado' }) >= 10) throw new Error('Este turno llegó al límite de 10 mensajes. Solicita otro turno si necesitas continuar.');
    const desde = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    if (await entities.MensajeAgentConnect.count({ user_id: context.user.id, momento: { $gte: desde }, estado_publicacion: 'publicado' }) >= 8) throw new Error('Espera unos minutos antes de enviar más mensajes.');

    const credentials = credentialOrNull();
    if (!credentials) throw new Error('Neo4j no está disponible; no publicaremos un mensaje sin guardar el consentimiento y el nodo de Agent Connect.');
    const messageId = crypto.randomUUID();
    const momento = new Date().toISOString();
    const consentimiento = await entities.ConsentimientoAgentConnect.create({
      accion_id: messageId, mensaje_id: messageId, passport_id: acceso.passport.id, user_id: context.user.id,
      finalidad: 'compartir_mensaje_agent_connect', version: VERSION_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT,
      texto: TEXTO_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT, aceptado: true, momento,
    });
    let mensaje;
    try {
      mensaje = await entities.MensajeAgentConnect.create({
        sala_id: SALA_AGENT_CONNECT, mensaje_id: messageId, turno_id: turno.turno_id,
        passport_id: acceso.passport.id, user_id: context.user.id, startup: acceso.passport.nombre,
        sector: acceso.passport.sector || '', interes: acceso.passport.busca || '', texto: data.texto.trim(),
        consentimiento_id: consentimiento.id, grafo_id: messageId, estado_publicacion: 'pendiente', momento,
      });
    } catch (error) {
      await entities.ConsentimientoAgentConnect.delete(consentimiento.id).catch(() => {});
      throw error;
    }
    const guardado = await crearMensajeAgentConnectAura(credentials, {
      sessionId: SALA_AGENT_CONNECT, messageId, userId: context.user.id, passportId: acceso.passport.id,
      startup: acceso.passport.nombre, sector: acceso.passport.sector || '', etapa: acceso.passport.etapa || '',
      interes: acceso.passport.busca || '', texto: data.texto.trim(), momento,
    });
    if (!guardado) {
      const borrado = await borrarMensajeAgentConnectAura(credentials, context.user.id, SALA_AGENT_CONNECT, messageId).catch(() => false);
      await entities.MensajeAgentConnect.update(mensaje.id, {
        estado_publicacion: borrado ? 'borrado' : 'borrado_pendiente',
        ...(borrado ? { texto: '', borrado_en: new Date().toISOString() } : {}),
      });
      throw new Error('Neo4j no confirmó el mensaje. No quedó visible en Agent Connect.');
    }
    try {
      await entities.MensajeAgentConnect.update(mensaje.id, { estado_publicacion: 'publicado' });
    } catch (error) {
      await borrarMensajeAgentConnectAura(credentials, context.user.id, SALA_AGENT_CONNECT, messageId).catch(() => false);
      await entities.MensajeAgentConnect.update(mensaje.id, { estado_publicacion: 'borrado', texto: '', borrado_en: new Date().toISOString() }).catch(() => {});
      throw error;
    }
    return { id: messageId, momento };
  });

async function completarBorradoMensaje(entities, credentials, context, mensaje) {
  const borrado = credentials && await borrarMensajeAgentConnectAura(credentials, context.user.id, SALA_AGENT_CONNECT, mensaje.mensaje_id);
  if (!borrado) return { borrado: false };
  await entities.MensajeAgentConnect.update(mensaje.id, {
    estado_publicacion: 'borrado', texto: '', borrado_en: new Date().toISOString(),
  });
  return { borrado: true, id: mensaje.mensaje_id };
}

export const retirarMensajeAgentConnect = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const entities = context.getBase44().asServiceRole.entities;
    const [mensaje] = await entities.MensajeAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, mensaje_id: data.id, user_id: context.user.id }, '-momento', 1);
    if (!mensaje) throw new Error('No encontramos ese aporte tuyo.');
    if (mensaje.estado_publicacion === 'borrado') return { borrado: true, id: data.id };
    if (mensaje.estado_publicacion === 'publicado') await entities.MensajeAgentConnect.update(mensaje.id, { estado_publicacion: 'borrado_pendiente' });
    return completarBorradoMensaje(entities, credentialOrNull(), context, mensaje);
  });

export const reintentarBorradoMensajeAgentConnect = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const entities = context.getBase44().asServiceRole.entities;
    const [mensaje] = await entities.MensajeAgentConnect.filter({ sala_id: SALA_AGENT_CONNECT, mensaje_id: data.id, user_id: context.user.id }, '-momento', 1);
    if (!mensaje || mensaje.estado_publicacion !== 'borrado_pendiente') return { borrado: true, id: data.id };
    return completarBorradoMensaje(entities, credentialOrNull(), context, mensaje);
  });

export const estadoAgentConnectParaLlamada = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const elegibilidad = await elegibilidadAgentConnect(context);
  if (!elegibilidad.elegible) return { elegible: false, grafoDisponible: null, cantidad: 0 };
  const credentials = credentialOrNull();
  if (!credentials) return { elegible: true, grafoDisponible: false, cantidad: 0 };
  const mensajes = await contextoAgentConnectParaLya(context, credentials);
  return { elegible: true, grafoDisponible: Array.isArray(mensajes), cantidad: mensajes?.length || 0 };
});
