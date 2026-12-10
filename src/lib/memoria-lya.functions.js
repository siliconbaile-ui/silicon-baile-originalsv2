import { createServerFn } from '@tanstack/react-start';
import { secrets } from 'base44:runtime';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { borrarMemoriaPersonalAura, borrarMemoriasPersonalesAura, contarMemoriasPersonalesAura, crearMemoriaPersonalAura, leerMemoriasPersonalesAura } from '@/lib/neo4j-aura.server';
import { TEXTO_CONSENTIMIENTO_MEMORIA, TEXTO_REVOCACION_MEMORIA, VERSION_CONSENTIMIENTO_MEMORIA } from '@/lib/memoria-lya-consentimiento';

const categorias = ['preferencia', 'relacion', 'acuerdo', 'objetivo'];
const credencialesAura = () => ({
  uri: secrets.get('NEO4J_URI'),
  database: secrets.get('NEO4J_DATABASE'),
  username: secrets.get('NEO4J_USERNAME'),
  password: secrets.get('NEO4J_PASSWORD'),
});
const configurada = credentials => Object.values(credentials).every(value => typeof value === 'string' && value.trim());
const ultimoConsentimiento = async (entities, userId) => {
  const [record] = await entities.ConsentimientoMemoriaLya.filter({ user_id: userId }, '-momento', 1);
  return record || null;
};

export const estadoMemoriaLya = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const base44 = context.getBase44();
  const credentials = credencialesAura();
  const consent = await ultimoConsentimiento(base44.asServiceRole.entities, context.user.id);
  const permitida = Boolean(consent?.aceptado && consent.version === VERSION_CONSENTIMIENTO_MEMORIA);
  if (!permitida) return { configurada: configurada(credentials), permitida: false, grafoDisponible: null, limpiezaPendiente: Boolean(consent?.limpieza_pendiente), recuerdos: [] };
  if (!configurada(credentials)) return { configurada: false, permitida: true, grafoDisponible: false, recuerdos: [] };
  const recuerdos = await leerMemoriasPersonalesAura(credentials, context.user.id, 40);
  return { configurada: true, permitida: true, grafoDisponible: Array.isArray(recuerdos), limpiezaPendiente: false, recuerdos: recuerdos || [] };
});

export const estadoMemoriaParaLlamada = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const credentials = credencialesAura();
  const consent = await ultimoConsentimiento(context.getBase44().asServiceRole.entities, context.user.id);
  const permitida = Boolean(consent?.aceptado && consent.version === VERSION_CONSENTIMIENTO_MEMORIA);
  if (!permitida) return { permitida: false, grafoDisponible: null, cantidad: 0 };
  if (!configurada(credentials)) return { permitida: true, grafoDisponible: false, cantidad: 0 };
  const cantidad = await contarMemoriasPersonalesAura(credentials, context.user.id);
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
  const borrada = configurada(credentials) ? await borrarMemoriasPersonalesAura(credentials, context.user.id) : false;
  if (borrada) await entities.ConsentimientoMemoriaLya.update(revocacion.id, { limpieza_pendiente: false, borrado_en: new Date().toISOString() });
  return { permitida: false, borrada };
});

export const reintentarBorradoMemoriaLya = createServerFn({ method: 'POST' }).middleware([requireUser]).handler(async ({ context }) => {
  const entities = context.getBase44().asServiceRole.entities;
  const ultimo = await ultimoConsentimiento(entities, context.user.id);
  if (ultimo?.aceptado || !ultimo?.limpieza_pendiente) return { borrada: true };
  const credentials = credencialesAura();
  if (!configurada(credentials)) return { borrada: false };
  const borrada = await borrarMemoriasPersonalesAura(credentials, context.user.id);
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
      userId: context.user.id,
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
    const ultimo = await ultimoConsentimiento(base44.asServiceRole.entities, context.user.id);
    if (!ultimo?.aceptado || ultimo.version !== VERSION_CONSENTIMIENTO_MEMORIA) throw new Error('El permiso de memoria está revocado.');
    const credentials = credencialesAura();
    if (!configurada(credentials)) throw new Error('La conexión privada con Neo4j no está configurada.');
    const borrada = await borrarMemoriaPersonalAura(credentials, context.user.id, data.id);
    if (!borrada) throw new Error('No pudimos borrar ese recuerdo de Neo4j.');
    return { id: data.id };
  });
