import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { borrarMemoriaPersonalAura, borrarMemoriasPersonalesAura, contarMemoriasPersonalesAura, crearMemoriaPersonalAura, leerMemoriasPersonalesAura } from '@/lib/neo4j-aura.server';
import { TEXTO_CONSENTIMIENTO_MEMORIA, TEXTO_REVOCACION_MEMORIA, VERSION_CONSENTIMIENTO_MEMORIA } from '@/lib/memoria-lya-consentimiento';
import { credencialesMemoriaAura as credencialesAura, memoriaAuraConfigurada as configurada, ultimoConsentimientoMemoria as ultimoConsentimiento } from '@/lib/memoria-lya.server';
import { titularMemoriaAura } from '@/lib/silicon-entorno.server';
import { entornoInvestigacionLya } from '@/lib/lya-investigacion.server';

const categorias = ['preferencia', 'relacion', 'acuerdo', 'objetivo'];
const titularAura = context => titularMemoriaAura(context.user.id, getRequest());

export const estadoMemoriaLya = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const base44 = context.getBase44();
  const credentials = credencialesAura();
  const consent = await ultimoConsentimiento(base44.asServiceRole.entities, context.user.id);
  const permitida = Boolean(consent?.aceptado && consent.version === VERSION_CONSENTIMIENTO_MEMORIA);
  if (!permitida) return { configurada: configurada(credentials), permitida: false, grafoDisponible: null, limpiezaPendiente: Boolean(consent?.limpieza_pendiente), recuerdos: [] };
  if (!configurada(credentials)) return { configurada: false, permitida: true, grafoDisponible: false, recuerdos: [] };
  const recuerdos = await leerMemoriasPersonalesAura(credentials, titularAura(context), 40);
  return { configurada: true, permitida: true, grafoDisponible: Array.isArray(recuerdos), limpiezaPendiente: false, recuerdos: recuerdos || [] };
});

export const estadoMemoriaParaLlamada = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const credentials = credencialesAura();
  const consent = await ultimoConsentimiento(context.getBase44().asServiceRole.entities, context.user.id);
  const permitida = Boolean(consent?.aceptado && consent.version === VERSION_CONSENTIMIENTO_MEMORIA);
  if (!permitida) return { permitida: false, grafoDisponible: null, cantidad: 0 };
  if (!configurada(credentials)) return { permitida: true, grafoDisponible: false, cantidad: 0 };
  const cantidad = await contarMemoriasPersonalesAura(credentials, titularAura(context));
  return { permitida: true, grafoDisponible: cantidad !== null, cantidad: cantidad || 0 };
});

export const consentirMemoriaLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ aceptado: z.literal(true), version: z.literal(VERSION_CONSENTIMIENTO_MEMORIA) }))
  .handler(async ({ context }) => {
    const credentials = credencialesAura();
    if (!configurada(credentials)) throw new Error('La conexión privada con Neo4j no está configurada.');
    const entities = context.getBase44().asServiceRole.entities;
    const ultimo = await ultimoConsentimiento(entities, context.user.id);
    if (ultimo?.aceptado && ultimo.version === VERSION_CONSENTIMIENTO_MEMORIA) return { permitida: true };
    if (ultimo?.limpieza_pendiente) throw new Error('Termina de borrar tus recuerdos anteriores antes de volver a activar la memoria.');
    await entities.ConsentimientoMemoriaLya.create({
      user_id: context.user.id,
      version: VERSION_CONSENTIMIENTO_MEMORIA,
      aceptado: true,
      texto: TEXTO_CONSENTIMIENTO_MEMORIA,
      momento: new Date().toISOString(),
    });
    return { permitida: true };
  });

export const revocarMemoriaLya = createServerFn({ method: 'POST' }).middleware([requireUser]).handler(async ({ context }) => {
  const entities = context.getBase44().asServiceRole.entities;
  const ultimo = await ultimoConsentimiento(entities, context.user.id);
  if (ultimo?.aceptado && ultimo.version !== VERSION_CONSENTIMIENTO_MEMORIA) throw new Error('No reconocemos la versión de tu consentimiento de memoria.');
  if (!ultimo?.aceptado && !ultimo?.limpieza_pendiente) return { permitida: false, borrada: true };
  const revocacion = ultimo?.limpieza_pendiente ? ultimo : await entities.ConsentimientoMemoriaLya.create({
    user_id: context.user.id,
    version: VERSION_CONSENTIMIENTO_MEMORIA,
    aceptado: false,
    texto: TEXTO_REVOCACION_MEMORIA,
    limpieza_pendiente: true,
    momento: new Date().toISOString(),
  });
  const credentials = credencialesAura();
  const borrada = configurada(credentials) ? await borrarMemoriasPersonalesAura(credentials, titularAura(context)) : false;
  if (borrada) await entities.ConsentimientoMemoriaLya.update(revocacion.id, { limpieza_pendiente: false, borrado_en: new Date().toISOString() });
  return { permitida: false, borrada };
});

export const reintentarBorradoMemoriaLya = createServerFn({ method: 'POST' }).middleware([requireUser]).handler(async ({ context }) => {
  const entities = context.getBase44().asServiceRole.entities;
  const ultimo = await ultimoConsentimiento(entities, context.user.id);
  if (ultimo?.aceptado || !ultimo?.limpieza_pendiente) return { borrada: true };
  const credentials = credencialesAura();
  if (!configurada(credentials)) return { borrada: false };
  const borrada = await borrarMemoriasPersonalesAura(credentials, titularAura(context));
  if (borrada) await entities.ConsentimientoMemoriaLya.update(ultimo.id, { limpieza_pendiente: false, borrado_en: new Date().toISOString() });
  return { borrada };
});

export const guardarMemoriaLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ categoria: z.enum(categorias), texto: z.string().trim().min(8).max(500) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const ultimo = await ultimoConsentimiento(base44.asServiceRole.entities, context.user.id);
    if (!ultimo?.aceptado || ultimo.version !== VERSION_CONSENTIMIENTO_MEMORIA) throw new Error('Activa el consentimiento de memoria personal antes de guardar un recuerdo.');
    const credentials = credencialesAura();
    if (!configurada(credentials)) throw new Error('La conexión privada con Neo4j no está configurada.');
    const memoryId = crypto.randomUUID();
    const guardada = await crearMemoriaPersonalAura(credentials, {
      userId: titularAura(context),
      memoryId,
      categoria: data.categoria,
      texto: data.texto.replace(/\s+/g, ' ').trim().slice(0, 500),
      momento: new Date().toISOString(),
    });
    if (!guardada) throw new Error('Neo4j no confirmó el guardado. Revisa la conexión e inténtalo nuevamente.');
    return { id: memoryId };
  });

export const borrarRecuerdoLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const entities = base44.asServiceRole.entities;
    const ultimo = await ultimoConsentimiento(entities, context.user.id);
    if (!ultimo?.aceptado || ultimo.version !== VERSION_CONSENTIMIENTO_MEMORIA) throw new Error('El permiso de memoria está revocado.');
    const credentials = credencialesAura();
    if (!configurada(credentials)) throw new Error('La conexión privada con Neo4j no está configurada.');
    const borrada = await borrarMemoriaPersonalAura(credentials, titularAura(context), data.id);
    if (!borrada) throw new Error('No pudimos borrar ese recuerdo de Neo4j.');
    const entorno = entornoInvestigacionLya(getRequest());
    if (entorno) await entities.InvestigacionLya.updateMany({
      user_id: context.user.id, entorno, memoria_id: data.id,
    }, { $unset: { memoria_id: '', memoria_consentimiento_id: '', memoria_version_guardado: '', memoria_guardada_en: '' } })
      .catch(error => { if (error?.status !== 404) throw error; });
    return { id: data.id };
  });
