import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin } from '@/lib/admin.server';
import { consentimientoMemoriaVigente, credencialesMemoriaAura, ultimoConsentimientoMemoria } from '@/lib/memoria-lya.server';
import { borrarMemoriaPersonalAura, crearMemoriaPersonalAura } from '@/lib/neo4j-aura.server';
import { titularMemoriaAura } from '@/lib/silicon-entorno.server';
import { consultaPublicaValida, createParallelTask, getParallelTask, inspeccionarWebhookTask, probarReceptorWebhookTask } from '@/lib/lya-parallel-task.server';
import {
  ahoraInvestigacion, buscarInvestigacionLya, claveParallelLya, conciliarInvestigacionLya,
  entornoInvestigacionLya, presentarInvestigacion, referenciasInvestigacionLya, secretoWebhookParallelLya, urlWebhookParallelLya, VERSION_INVESTIGACION_LYA,
} from '@/lib/lya-investigacion.server';

const idRegistro = z.string().regex(/^[A-Za-z0-9_-]{8,80}$/);
const consulta = z.string().trim().min(12).max(300).refine(consultaPublicaValida, 'Usa un tema público sin enlaces, correos ni identificadores.');
const permisoActual = async (entities, userId) => {
  const permiso = await ultimoConsentimientoMemoria(entities, userId);
  return consentimientoMemoriaVigente(permiso) ? permiso.id : null;
};

function recursos(context) {
  const request = getRequest();
  const entorno = entornoInvestigacionLya(request);
  if (!entorno) throw new Error('Las investigaciones de Lya están habilitadas en Datos de prueba.');
  const entities = context.getBase44().asServiceRole.entities;
  return { request, entities, tabla: entities.InvestigacionLya, propio: { user_id: context.user.id, entorno } };
}

async function registroPropio(tabla, propio, id) {
  const registro = await buscarInvestigacionLya(tabla, { ...propio, id });
  if (!registro) throw new Error('No encontramos esa investigación en tu cuenta.');
  return registro;
}

export const listarInvestigacionesLya = createServerFn({ method: 'GET' }).middleware([requireUser])
  .handler(async ({ context }) => {
    const { tabla, propio, entities } = recursos(context);
    const [registros, consentimientoId] = await Promise.all([
      tabla.filter({ ...propio, estado: { $ne: 'registrada' } }, '-creada_en', 12),
      permisoActual(entities, context.user.id),
    ]);
    return { investigaciones: registros.map(r => presentarInvestigacion(r, consentimientoId)) };
  });

export const iniciarInvestigacionLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ consulta, aceptado: z.literal(true), solicitud_id: z.string().uuid() }))
  .handler(async ({ context, data }) => {
    const { request, tabla, propio } = recursos(context);
    const clave = claveParallelLya();
    if (!clave) throw new Error('Parallel Task todavía no está disponible.');
    const llave = { ...propio, solicitud_id: data.solicitud_id };
    let registro = await buscarInvestigacionLya(tabla, llave);
    if (!registro) {
      const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const recientes = await tabla.filter({ ...propio, creada_en: { $gte: desde } }, '-creada_en', 3);
      if (recientes.length >= 3) throw new Error('Tu cuenta alcanzó el límite de tres investigaciones en 24 horas.');
      await tabla.upsert([llave], { key: ['user_id', 'entorno', 'solicitud_id'] });
      registro = await buscarInvestigacionLya(tabla, llave);
    }
    if (!registro) throw new Error('No se pudo registrar la solicitud.');
    // The transition locks this request before any potentially billable provider action.
    const correlacion = crypto.randomUUID();
    const cambios = {
      consulta: data.consulta, version_autorizacion: VERSION_INVESTIGACION_LYA, estado: 'iniciando',
      correlacion_proveedor: correlacion, creada_en: ahoraInvestigacion(), actualizada_en: ahoraInvestigacion(),
    };
    const reclamada = await tabla.updateMany({ ...llave, id: registro.id, estado: 'registrada' }, { $set: cambios });
    if (reclamada.updated !== 1) {
      const actual = await registroPropio(tabla, propio, registro.id);
      if (actual.consulta !== data.consulta) throw new Error('La solicitud ya corresponde a otro tema.');
      return { investigacion: presentarInvestigacion(actual) };
    }

    const webhookUrl = urlWebhookParallelLya(request);
    const { grafo, referencias } = await referenciasInvestigacionLya(data.consulta, propio.entorno);
    await tabla.updateMany({ ...llave, id: registro.id, estado: 'iniciando' }, {
      $set: { grafo, notificacion: Boolean(webhookUrl) },
    });
    let run;
    try {
      run = await createParallelTask({ clave, consulta: data.consulta, referencias, webhookUrl, solicitudId: correlacion });
    } catch (error) {
      // A timeout may hide a run already accepted by Parallel. Keep the same record and do not resend.
      const rechazo = error.status >= 400 && error.status < 500;
      if (rechazo) await tabla.updateMany({ ...llave, id: registro.id, estado: 'iniciando' }, {
        $set: { estado: 'fallida', grafo, actualizada_en: ahoraInvestigacion() },
      });
      const actual = await registroPropio(tabla, propio, registro.id);
      return { investigacion: presentarInvestigacion(actual) };
    }
    const iniciado = {
      grafo, estado: 'en_curso', proveedor_run_id: run.runId, notificacion: Boolean(webhookUrl),
      actualizada_en: ahoraInvestigacion(),
    };
    await tabla.updateMany({ ...llave, id: registro.id, estado: 'iniciando' }, { $set: iniciado });
    return { investigacion: presentarInvestigacion(await registroPropio(tabla, propio, registro.id)) };
  });

export const actualizarInvestigacionLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: idRegistro, diagnosticar: z.boolean().default(false) }))
  .handler(async ({ context, data }) => {
    const { request, tabla, propio, entities } = recursos(context);
    const registro = await registroPropio(tabla, propio, data.id);
    if (data.diagnosticar) {
      assertAdmin(context);
      if (propio.entorno !== 'dev' || !registro.proveedor_run_id) throw new Error('La investigación no tiene un encargo de prueba.');
      const args = { clave: claveParallelLya(), runId: registro.proveedor_run_id };
      const receptor = urlWebhookParallelLya(request);
      const [run, destino, sonda] = await Promise.all([
        getParallelTask(args), inspeccionarWebhookTask({ ...args, destino: receptor }),
        probarReceptorWebhookTask({ secreto: secretoWebhookParallelLya(), destino: receptor }),
      ]);
      return { diagnostico: { estadoProveedor: run.estado, ...destino, finalizadaPor: registro.finalizada_por, pruebaFirma: sonda } };
    }
    const ultima = Date.parse(registro.consultada_en) || 0;
    const reclamada = registro.estado === 'en_curso' && Date.now() - ultima >= 10_000 && (await tabla.updateMany({
      ...propio, id: registro.id, estado: 'en_curso', consultada_en: registro.consultada_en ?? null,
    }, { $set: { consultada_en: ahoraInvestigacion() } })).updated === 1;
    const [actual, consentimientoId] = await Promise.all([
      reclamada ? conciliarInvestigacionLya(tabla, registro, 'consulta') : registro, permisoActual(entities, context.user.id),
    ]);
    return { investigacion: presentarInvestigacion(actual, consentimientoId) };
  });

async function idMemoriaInvestigacion(id, consentimientoId) {
  const datos = new TextEncoder().encode(JSON.stringify(['investigacion-lya-v1', id, consentimientoId]));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', datos)).slice(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x40;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export const guardarAprendizajeInvestigacionLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: idRegistro, texto: z.string().trim().min(8).max(500), aceptado: z.literal(true) }))
  .handler(async ({ context, data }) => {
    const { request, tabla, propio, entities } = recursos(context);
    const registro = await registroPropio(tabla, propio, data.id);
    if (registro.estado !== 'completada') throw new Error('La investigación debe terminar antes de guardar un aprendizaje.');
    const consentimientoId = await permisoActual(entities, context.user.id);
    if (!consentimientoId) throw new Error('Activa el consentimiento de memoria personal antes de guardar.');
    if (registro.memoria_consentimiento_id === consentimientoId && registro.memoria_id) {
      return { investigacion: presentarInvestigacion(registro, consentimientoId) };
    }
    const credenciales = credencialesMemoriaAura();
    const userId = titularMemoriaAura(context.user.id, request);
    const memoryId = await idMemoriaInvestigacion(data.id, consentimientoId);
    const momento = ahoraInvestigacion();
    const guardada = await crearMemoriaPersonalAura(credenciales, {
      userId, memoryId, categoria: 'objetivo', texto: data.texto.replace(/\s+/g, ' '), momento, origen: 'investigacion:' + registro.id,
    });
    if (!guardada) throw new Error('Neo4j no confirmó el guardado del aprendizaje.');
    if (await permisoActual(entities, context.user.id) !== consentimientoId) {
      await borrarMemoriaPersonalAura(credenciales, userId, memoryId);
      throw new Error('Tu permiso cambió antes de guardar el aprendizaje.');
    }
    const cambios = {
      memoria_id: memoryId, memoria_consentimiento_id: consentimientoId,
      memoria_version_guardado: 'aprendizaje-investigacion-lya-v1', memoria_guardada_en: momento,
    };
    await tabla.updateMany({ ...propio, id: registro.id, estado: 'completada' }, { $set: cambios });
    return { investigacion: presentarInvestigacion({ ...registro, ...cambios }, consentimientoId) };
  });
