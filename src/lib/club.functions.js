import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin } from '@/lib/admin.server';

export const VERSION_CONSENTIMIENTO_CLUB = 'club-passport-v1';
export const TEXTO_CONSENTIMIENTO_CLUB = 'Autorizo que la administración de SiliconBaile revise el nombre y correo de mi cuenta, y el nombre, país, sector, etapa, actividad y sitio web de mi Startup Passport para decidir mi acceso a The Club. La solicitud y esta aceptación quedarán registradas y serán visibles para la administración. Esto no publica mi ficha en el directorio ni autoriza grabar o emitir mi voz.';
export const VERSION_CONSENTIMIENTO_MENSAJE_CLUB = 'club-message-v1';
export const TEXTO_CONSENTIMIENTO_MENSAJE_CLUB = 'Autorizo que este texto se guarde y se comparta con las personas participantes de The Club para el turno de texto que me concedió la moderación. No autorizo grabar ni emitir audio.';
const SALA_PRINCIPAL = 'siliconbaile-principal';

const propio = async context => {
  const [passport] = await context.getBase44().entities.StartupPassport.filter({ created_by_id: context.user.id }, '-created_date', 1);
  return passport ?? null;
};

export const miElegibilidadClub = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role === 'admin') return { estado: 'moderador' };
  const passport = await propio(context);
  if (!passport) return { estado: 'sin_passport' };
  const solicitudes = await context.getBase44().asServiceRole.entities.SolicitudAccesoClub.filter({
    passport_id: passport.id, user_id: context.user.id,
  }, '-momento', 1);
  const solicitud = solicitudes[0];
  if (!solicitud) return { estado: 'sin_solicitud' };
  if (solicitud.estado === 'pendiente') return solicitud.passport_updated_date === passport.updated_date
    ? { estado: 'en_revision' }
    : { estado: 'cambios_pendientes' };
  if (solicitud.estado === 'rechazada') return { estado: 'rechazada' };
  if (solicitud.estado === 'aprobada' && solicitud.passport_updated_date !== passport.updated_date) return { estado: 'cambios_pendientes' };
  return solicitud.estado === 'aprobada'
    ? { estado: 'aprobado', startup: passport.nombre, aprobado_en: solicitud.respondida_en }
    : { estado: 'sin_solicitud' };
});

async function requerirParticipanteClub(context) {
  if (context.user.role === 'admin') return { moderador: true, passport: null };
  const passport = await propio(context);
  if (!passport) throw new Error('Completa un Startup Passport y solicita acceso a The Club.');
  const [solicitud] = await context.getBase44().asServiceRole.entities.SolicitudAccesoClub.filter({
    passport_id: passport.id, user_id: context.user.id, estado: 'aprobada',
  }, '-momento', 1);
  if (!solicitud || solicitud.passport_updated_date !== passport.updated_date) throw new Error('Tu acceso a The Club está pendiente de aprobación.');
  return { moderador: false, passport };
}

export const obtenerSalaClub = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const acceso = await requerirParticipanteClub(context);
  const entities = context.getBase44().asServiceRole.entities;
  const [turnos, mensajes] = await Promise.all([
    entities.SolicitudTurnoClub.filter({ sala_id: SALA_PRINCIPAL, estado: { $in: ['pendiente', 'en_turno'] } }, 'momento', 50),
    entities.MensajeClub.filter({ sala_id: SALA_PRINCIPAL }, '-momento', 50),
  ]);
  return {
    moderador: acceso.moderador,
    miTurno: turnos.find(turno => turno.user_id === context.user.id)?.id ?? null,
    turnoActivo: turnos.find(turno => turno.estado === 'en_turno')?.id ?? null,
    turnos: turnos.map(turno => ({ id: turno.id, startup: turno.startup, estado: turno.estado, momento: turno.momento })),
    mensajes: mensajes.reverse().map(mensaje => ({ id: mensaje.id, user_id: mensaje.user_id, startup: mensaje.startup, texto: mensaje.texto, momento: mensaje.momento, turno_id: mensaje.turno_id })),
  };
});

export const solicitarTurnoClub = createServerFn({ method: 'POST' }).middleware([requireUser]).handler(async ({ context }) => {
  const acceso = await requerirParticipanteClub(context);
  if (acceso.moderador) throw new Error('La administración modera la mesa; no solicita turno de participante.');
  const entities = context.getBase44().asServiceRole.entities;
  const existentes = await entities.SolicitudTurnoClub.filter({ sala_id: SALA_PRINCIPAL, user_id: context.user.id, estado: { $in: ['pendiente', 'en_turno'] } }, '-momento', 1);
  if (existentes.length) return { id: existentes[0].id, estado: existentes[0].estado };
  const turno = await entities.SolicitudTurnoClub.create({
    sala_id: SALA_PRINCIPAL, passport_id: acceso.passport.id, user_id: context.user.id,
    startup: acceso.passport.nombre, estado: 'pendiente', momento: new Date().toISOString(),
  });
  return { id: turno.id, estado: turno.estado };
});

export const retirarTurnoClub = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(64) }))
  .handler(async ({ data, context }) => {
    await requerirParticipanteClub(context);
    const entity = context.getBase44().asServiceRole.entities.SolicitudTurnoClub;
    const turno = await entity.get(data.id).catch(error => error.status === 404 ? null : Promise.reject(error));
    if (!turno || turno.sala_id !== SALA_PRINCIPAL || turno.user_id !== context.user.id || turno.estado !== 'pendiente') throw new Error('Solo puedes retirar tu turno pendiente.');
    await entity.update(turno.id, { estado: 'retirado', finalizado_en: new Date().toISOString() });
    return { id: turno.id };
  });

export const moderarTurnoClub = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(64), decision: z.enum(['conceder', 'finalizar', 'retirar']) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const entity = context.getBase44().asServiceRole.entities.SolicitudTurnoClub;
    const turno = await entity.get(data.id).catch(error => error.status === 404 ? null : Promise.reject(error));
    if (!turno || turno.sala_id !== SALA_PRINCIPAL) throw new Error('No encontramos ese turno.');
    const momento = new Date().toISOString();
    if (data.decision === 'conceder') {
      if (turno.estado !== 'pendiente') throw new Error('Ese turno ya no está pendiente.');
      const activos = await entity.filter({ sala_id: turno.sala_id, estado: 'en_turno' }, '-momento', 1);
      if (activos.length) throw new Error('Finaliza el turno activo antes de conceder el siguiente.');
      await entity.update(turno.id, { estado: 'en_turno', iniciado_en: momento, moderado_por: context.user.id });
    } else {
      const estadosPermitidos = data.decision === 'finalizar' ? ['en_turno'] : ['pendiente'];
      if (!estadosPermitidos.includes(turno.estado)) throw new Error('Ese turno no admite esta acción.');
      await entity.update(turno.id, { estado: data.decision === 'finalizar' ? 'completado' : 'retirado', finalizado_en: momento, moderado_por: context.user.id });
    }
    return { id: turno.id };
  });

export const publicarMensajeClub = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ turno_id: z.string().min(1).max(64), texto: z.string().trim().min(1).max(500), aceptado: z.literal(true), version: z.literal(VERSION_CONSENTIMIENTO_MENSAJE_CLUB) }))
  .handler(async ({ data, context }) => {
    const acceso = await requerirParticipanteClub(context);
    if (acceso.moderador) throw new Error('La administración no publica mensajes de participante desde esta vista.');
    const entities = context.getBase44().asServiceRole.entities;
    const turno = await entities.SolicitudTurnoClub.get(data.turno_id).catch(error => error.status === 404 ? null : Promise.reject(error));
    if (!turno || turno.sala_id !== SALA_PRINCIPAL || turno.user_id !== context.user.id || turno.estado !== 'en_turno') throw new Error('La moderación debe concederte el turno antes de enviar texto.');
    if (await entities.MensajeClub.count({ turno_id: turno.id }) >= 12) throw new Error('Este turno llegó al límite de 12 mensajes. Solicita otro turno si necesitas continuar.');
    const recientesDesde = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    if (await entities.MensajeClub.count({ user_id: context.user.id, momento: { $gte: recientesDesde } }) >= 8) throw new Error('Espera unos minutos antes de enviar más mensajes.');

    const momento = new Date().toISOString();
    const mensajeId = crypto.randomUUID();
    const consentimiento = await entities.ConsentimientoClub.create({
      accion_id: mensajeId, mensaje_id: mensajeId, passport_id: acceso.passport.id, user_id: context.user.id,
      finalidad: 'compartir_mensaje_en_turno', version: VERSION_CONSENTIMIENTO_MENSAJE_CLUB,
      texto: TEXTO_CONSENTIMIENTO_MENSAJE_CLUB, aceptado: true, momento,
    });
    const mensaje = await entities.MensajeClub.create({
      mensaje_id: mensajeId, sala_id: SALA_PRINCIPAL, turno_id: turno.id, user_id: context.user.id,
      startup: acceso.passport.nombre, texto: data.texto.trim(), consentimiento_id: consentimiento.id, momento,
    });
    return { id: mensaje.id, momento: mensaje.momento };
  });

export const solicitarAccesoClub = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ aceptado: z.literal(true), version: z.literal(VERSION_CONSENTIMIENTO_CLUB) }))
  .handler(async ({ context }) => {
    const passport = await propio(context);
    if (!passport || !passport.nombre?.trim() || !passport.pais?.trim() || !passport.actividad?.trim()) {
      throw new Error('Completa y guarda nombre, país y actividad en tu Startup Passport antes de solicitar acceso.');
    }
    const entities = context.getBase44().asServiceRole.entities;
    const [ultima] = await entities.SolicitudAccesoClub.filter({ passport_id: passport.id, user_id: context.user.id }, '-momento', 1);
    if (ultima?.estado === 'pendiente' && ultima.passport_updated_date === passport.updated_date) return { id: ultima.id, estado: ultima.estado };
    if (ultima?.estado === 'pendiente') await entities.SolicitudAccesoClub.update(ultima.id, { estado: 'obsoleta', respondida_en: new Date().toISOString() });
    if (ultima?.estado === 'aprobada' && ultima.passport_updated_date === passport.updated_date) return { id: ultima.id, estado: ultima.estado };

    const momento = new Date().toISOString();
    const solicitudId = crypto.randomUUID();
    const consentimiento = await entities.ConsentimientoClub.create({
      accion_id: solicitudId,
      passport_id: passport.id,
      user_id: context.user.id,
      finalidad: 'revisar_passport_para_acceso_club',
      version: VERSION_CONSENTIMIENTO_CLUB,
      texto: TEXTO_CONSENTIMIENTO_CLUB,
      aceptado: true,
      momento,
    });
    const solicitud = await entities.SolicitudAccesoClub.create({
      solicitud_id: solicitudId,
      passport_id: passport.id,
      passport_updated_date: passport.updated_date,
      user_id: context.user.id,
      user_name: context.user.full_name || '',
      user_email: context.user.email || '',
      consentimiento_id: consentimiento.id,
      estado: 'pendiente',
      momento,
    });
    return { id: solicitud.id, estado: solicitud.estado };
  });

export const resolverSolicitudAccesoClub = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(64), decision: z.enum(['aprobada', 'rechazada']) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const entities = context.getBase44().entities;
    const solicitud = await entities.SolicitudAccesoClub.get(data.id).catch(error => error.status === 404 ? null : Promise.reject(error));
    if (!solicitud || solicitud.estado !== 'pendiente') throw new Error('Esta solicitud ya fue resuelta o no existe.');
    const respondida_en = new Date().toISOString();
    const passport = await entities.StartupPassport.get(solicitud.passport_id).catch(error => error.status === 404 ? null : Promise.reject(error));
    if (!passport || passport.created_by_id !== solicitud.user_id) throw new Error('El Passport asociado a esta solicitud ya no está disponible.');
    if (passport.updated_date !== solicitud.passport_updated_date) {
      await entities.SolicitudAccesoClub.update(solicitud.id, { estado: 'obsoleta', respondida_en, respondida_por: context.user.id });
      return { id: solicitud.id, estado: 'obsoleta' };
    }
    await entities.SolicitudAccesoClub.update(solicitud.id, {
      estado: data.decision, respondida_en, respondida_por: context.user.id,
    });
    return { id: solicitud.id, estado: data.decision };
  });
