import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';

const Id = z.string().min(1).max(64);
const PUBLICOS = ['id', 'nombre', 'pais', 'sector', 'etapa', 'actividad', 'busca', 'sitio_web'];
const publica = f => Object.fromEntries(PUBLICOS.map(k => [k, f[k] ?? '']));
const MAX_PENDIENTES = 20;
const no404 = error => { if (error.status === 404) return null; throw error; };

// Public directory: only startups approved by the administration, without owner data.
export const listDirectorio = createServerFn({ method: 'GET' }).handler(async ({ context }) => {
  const fichas = await context.getBase44().asServiceRole.entities.FichaDirectorio.filter({ estado: 'publicada' }, 'nombre', 200);
  return fichas.map(publica);
});

export const getMiRed = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const e = context.getBase44().asServiceRole.entities;
  const uid = context.user.id;
  const [[ficha], [passport], enviadas, recibidas] = await Promise.all([
    e.FichaDirectorio.filter({ owner_id: uid, estado: 'publicada' }, '-created_date', 1),
    e.StartupPassport.filter({ created_by_id: uid }, '-created_date', 1),
    e.ConexionStartup.filter({ de_user_id: uid }, '-created_date', 100),
    e.ConexionStartup.filter({ para_user_id: uid }, '-created_date', 100),
  ]);
  const vista = enviada => c => ({
    id: c.id, estado: c.estado, mensaje: c.mensaje || '', fecha: c.created_date, enviada,
    otra: { ficha_id: enviada ? c.para_ficha_id : c.de_ficha_id, nombre: (enviada ? c.para_nombre : c.de_nombre) || 'Startup' },
    contacto: c.estado === 'aceptada' ? (enviada ? c.para_email : c.de_email) || '' : '',
  });
  return {
    ficha: ficha ? { id: ficha.id, nombre: ficha.nombre } : null,
    passport: passport ? { visibilidad: passport.visibilidad } : null,
    conexiones: [...enviadas.map(vista(true)), ...recibidas.map(vista(false))],
  };
});

export const solicitarConexion = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ para_ficha_id: Id, mensaje: z.string().trim().max(400).optional(), consentimiento: z.literal(true) }))
  .handler(async ({ data, context }) => {
    const e = context.getBase44().asServiceRole.entities;
    const uid = context.user.id;
    const [propia] = await e.FichaDirectorio.filter({ owner_id: uid, estado: 'publicada' }, '-created_date', 1);
    if (!propia) throw new Error('Tu startup necesita estar aprobada en el directorio para solicitar conexiones.');
    const destino = await e.FichaDirectorio.get(data.para_ficha_id).catch(no404);
    if (!destino || destino.estado !== 'publicada') throw new Error('Esa startup ya no está en el directorio.');
    if (destino.owner_id === uid) throw new Error('No puedes conectar con tu propia startup.');
    const abiertas = await e.ConexionStartup.filter({ estado: { $in: ['pendiente', 'aceptada'] }, $or: [{ de_user_id: uid, para_user_id: destino.owner_id }, { de_user_id: destino.owner_id, para_user_id: uid }] }, '-created_date', 1);
    if (abiertas.length) throw new Error('Ya existe una solicitud o conexión con esa startup.');
    if (await e.ConexionStartup.count({ de_user_id: uid, estado: 'pendiente' }) >= MAX_PENDIENTES) throw new Error(`Tienes ${MAX_PENDIENTES} solicitudes pendientes. Espera respuestas antes de enviar más.`);
    const saved = await e.ConexionStartup.create({
      de_ficha_id: propia.id, para_ficha_id: destino.id, de_user_id: uid, para_user_id: destino.owner_id,
      de_nombre: propia.nombre, para_nombre: destino.nombre, mensaje: data.mensaje || '', de_email: context.user.email, estado: 'pendiente',
    });
    return { id: saved.id };
  });

export const responderConexion = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: Id, decision: z.enum(['aceptada', 'rechazada', 'retirada']) }))
  .handler(async ({ data, context }) => {
    const e = context.getBase44().asServiceRole.entities;
    const c = await e.ConexionStartup.get(data.id).catch(no404);
    const uid = context.user.id;
    const permitido = c && c.estado === 'pendiente' && (data.decision === 'retirada' ? c.de_user_id === uid : c.para_user_id === uid);
    if (!permitido) throw new Error('Esta solicitud ya no admite esa acción.');
    await e.ConexionStartup.update(c.id, { estado: data.decision, respondida_en: ahoraIso(), ...(data.decision === 'aceptada' ? { para_email: context.user.email } : {}) });
    return { id: c.id, estado: data.decision };
  });

export const listRevision = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [] };
  const e = context.getBase44().entities;
  const [passports, fichas] = await Promise.all([
    e.StartupPassport.filter({ visibilidad: 'revision_directorio' }, '-updated_date', 200),
    e.FichaDirectorio.list('-updated_date', 200),
  ]);
  const porPassport = new Map(fichas.map(f => [f.passport_id, f]));
  const items = passports.map(p => {
    const f = porPassport.get(p.id);
    return { ...p, ficha: f ? { id: f.id, estado: f.estado, aprobada_en: f.aprobada_en } : null, cambios: Boolean(f && f.aprobada_en && p.updated_date > f.aprobada_en) };
  });
  const solicitudesClub = await e.SolicitudAccesoClub.filter({ estado: 'pendiente' }, 'momento', 100);
  const passportsClub = solicitudesClub.length
    ? await e.StartupPassport.filter({ id: { $in: solicitudesClub.map(solicitud => solicitud.passport_id) } }, '-updated_date', 100)
    : [];
  const porIdClub = new Map(passportsClub.map(passport => [passport.id, passport]));
  const accesosClub = solicitudesClub.map(solicitud => {
    const passport = porIdClub.get(solicitud.passport_id);
    return passport && passport.updated_date === solicitud.passport_updated_date ? {
      id: solicitud.id, user_id: solicitud.user_id, user_name: solicitud.user_name || '', user_email: solicitud.user_email || '', momento: solicitud.momento,
      nombre: passport.nombre, pais: passport.pais, sector: passport.sector || '', etapa: passport.etapa || '',
      actividad: passport.actividad, sitio_web: passport.sitio_web || '',
    } : null;
  });
  return { forbidden: false, items, solicitudesClub: accesosClub.filter(Boolean) };
});

export const aprobarFicha = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({ passport_id: Id })).handler(async ({ data, context }) => {
  assertAdmin(context);
  const e = context.getBase44().entities;
  const p = await e.StartupPassport.get(data.passport_id);
  if (p.visibilidad !== 'revision_directorio') throw new Error('El titular no ha pedido aparecer en el directorio.');
  const [prev] = await e.FichaDirectorio.filter({ passport_id: p.id }, '-created_date', 1);
  const ficha = {
    passport_id: p.id, owner_id: p.created_by_id, nombre: p.nombre, pais: p.pais, sector: p.sector || '', etapa: p.etapa || '',
    actividad: p.actividad, busca: p.busca || '', sitio_web: p.sitio_web || '', estado: 'publicada', aprobada_en: ahoraIso(), aprobada_por: firma(context.user),
  };
  const saved = prev ? await e.FichaDirectorio.update(prev.id, ficha) : await e.FichaDirectorio.create(ficha);
  return { id: saved.id };
});

export const retirarFicha = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({ id: Id })).handler(async ({ data, context }) => {
  assertAdmin(context);
  await context.getBase44().entities.FichaDirectorio.update(data.id, { estado: 'retirada' });
  return { id: data.id };
});
