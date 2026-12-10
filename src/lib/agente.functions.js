import { createServerFn } from '@tanstack/react-start';
import { secrets } from 'base44:runtime';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { diaSantiago } from '@/lib/fechas';
import { TOPE_AGENTE_SEG_MES } from '@/lib/elevenlabs-constantes';
import { claveElevenLabs, usadoMes } from '@/lib/elevenlabs.server';
import { contextoAgente, conversacion, sincronizarAgente, urlFirmada } from '@/lib/agente.server';
import { TEXTO_CONSENTIMIENTO_LLAMADA, VERSION_CONSENTIMIENTO_LLAMADA } from '@/lib/agente-consentimiento';
import { VERSION_CONSENTIMIENTO_MEMORIA } from '@/lib/memoria-lya-consentimiento';
import { leerMemoriasPersonalesAura } from '@/lib/neo4j-aura.server';
import { contextoAgentConnectParaLya } from '@/lib/agent-connect.server';

const config = async sr => (await sr.entities.AgenteConfig.list('-updated_date', 1))[0] ?? null;
const espera = ms => new Promise(r => setTimeout(r, ms));

export const guardarAgente = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ activo: z.boolean(), voice_id: z.string().min(1).max(64), voz_nombre: z.string().max(120) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    if (!claveElevenLabs()) throw new Error('Falta la clave de ElevenLabs.');
    const e = context.getBase44().entities;
    const prev = await config(context.getBase44());
    const agent_id = await sincronizarAgente({ agentId: prev?.agent_id, voiceId: data.voice_id });
    const patch = { ...data, agent_id, actualizado_por: firma(context.user) };
    if (prev) await e.AgenteConfig.update(prev.id, patch); else await e.AgenteConfig.create(patch);
    return { agent_id };
  });

// Signed-in members only: each call spends ElevenLabs minutes. The context is built here from published records.
export const iniciarAgente = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ aceptado: z.literal(true), version: z.literal(VERSION_CONSENTIMIENTO_LLAMADA), usar_memoria: z.boolean().default(false), usar_agent_connect: z.boolean().default(false) }))
  .handler(async ({ data, context }) => {
  const sr = context.getBase44().asServiceRole;
  const c = await config(sr);
  if (!c?.activo || !c.agent_id || !claveElevenLabs()) return { disponible: false, motivo: 'El agente de voz está apagado por ahora.' };
  if (await usadoMes(sr.entities, 'agente') >= TOPE_AGENTE_SEG_MES) return { disponible: false, motivo: 'Se usaron todos los minutos del agente de este mes.' };
  const neo4jCredentials = {
    uri: secrets.get('NEO4J_URI'),
    database: secrets.get('NEO4J_DATABASE'),
    username: secrets.get('NEO4J_USERNAME'),
    password: secrets.get('NEO4J_PASSWORD'),
  };
  const auraConfigurada = Object.values(neo4jCredentials).every(value => typeof value === 'string' && value.trim());
  let memoriasPersonales = [];
  let mensajesAgentConnect = [];
  if (data.usar_memoria && auraConfigurada) {
    const [consentimiento] = await sr.entities.ConsentimientoMemoriaLya.filter({ user_id: context.user.id }, '-momento', 1);
    if (consentimiento?.aceptado && consentimiento.version === VERSION_CONSENTIMIENTO_MEMORIA) {
      memoriasPersonales = await leerMemoriasPersonalesAura(neo4jCredentials, context.user.id, 6) || [];
      const [vigente] = await sr.entities.ConsentimientoMemoriaLya.filter({ user_id: context.user.id }, '-momento', 1);
      if (!vigente?.aceptado || vigente.version !== VERSION_CONSENTIMIENTO_MEMORIA) memoriasPersonales = [];
    }
  }
  if (data.usar_agent_connect && auraConfigurada) {
    const mensajes = await contextoAgentConnectParaLya(context, neo4jCredentials);
    mensajesAgentConnect = Array.isArray(mensajes) ? mensajes : [];
  }
  const [signed_url, contextoInicial] = await Promise.all([
    urlFirmada(c.agent_id),
    contextoAgente(sr, auraConfigurada ? neo4jCredentials : null, memoriasPersonales, mensajesAgentConnect),
  ]);
  let { contexto, hora } = contextoInicial;
  if (memoriasPersonales.length) {
    const [vigente] = await sr.entities.ConsentimientoMemoriaLya.filter({ user_id: context.user.id }, '-momento', 1);
    if (!vigente?.aceptado || vigente.version !== VERSION_CONSENTIMIENTO_MEMORIA) {
      memoriasPersonales = [];
      ({ contexto, hora } = await contextoAgente(sr, auraConfigurada ? neo4jCredentials : null, [], mensajesAgentConnect));
    }
  }
  if (mensajesAgentConnect.length) {
    const vigentes = await contextoAgentConnectParaLya(context, neo4jCredentials);
    const actualizados = Array.isArray(vigentes) ? vigentes : [];
    if (actualizados.map(mensaje => mensaje.id).join('|') !== mensajesAgentConnect.map(mensaje => mensaje.id).join('|')) {
      mensajesAgentConnect = actualizados;
      ({ contexto, hora } = await contextoAgente(sr, auraConfigurada ? neo4jCredentials : null, memoriasPersonales, mensajesAgentConnect));
    }
  }
  const consentimiento = await sr.entities.ConsentimientoLlamada.create({
    user_id: context.user.id,
    finalidad: 'llamada_privada_lya',
    version: VERSION_CONSENTIMIENTO_LLAMADA,
    texto: TEXTO_CONSENTIMIENTO_LLAMADA,
    aceptado: true,
    incluyo_memoria_personal: memoriasPersonales.length > 0,
    incluyo_agent_connect: mensajesAgentConnect.length > 0,
    proveedor: 'elevenlabs',
    momento: ahoraIso(),
  });
  return { disponible: true, signed_url, variables: { nombre: (context.user.full_name || 'oyente').split(' ')[0], hora, contexto } };
});

// Records the real duration reported by ElevenLabs, once per conversation of our own agent.
export const cerrarAgente = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ conversation_id: z.string().regex(/^[A-Za-z0-9_-]{6,80}$/) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const [ya] = await sr.entities.ConsumoProveedor.filter({ producto: 'agente', referencia: data.conversation_id }, '-momento', 1);
    if (ya) return { segundos: ya.unidades };
    const c = await config(sr);
    let conv = null;
    for (let i = 0; i < 4; i++) {
      conv = await conversacion(data.conversation_id).catch(() => null);
      if (conv?.metadata?.call_duration_secs) break;
      await espera(2500);
    }
    if (!conv || conv.agent_id !== c?.agent_id) return { segundos: 0 };
    const segundos = Math.ceil(conv.metadata?.call_duration_secs || 0);
    await sr.entities.ConsumoProveedor.create({ proveedor: 'elevenlabs', producto: 'agente', modelo: 'elevenagents', unidades: segundos, mes: diaSantiago().slice(0, 7), referencia: data.conversation_id, detalle: 'Llamada con Orbital · Agent Connect', actor: firma(context.user), momento: ahoraIso() });
    return { segundos };
  });
