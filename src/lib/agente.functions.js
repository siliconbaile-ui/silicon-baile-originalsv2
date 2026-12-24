import { esAgenteCabina } from './duo-ensayo.server.js';
import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { secrets } from 'base44:runtime';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { diaSantiago } from '@/lib/fechas';
import { MAX_LLAMADA_SEG, TOPE_AGENTE_SEG_MES } from '@/lib/elevenlabs-constantes';
import { claveElevenLabs, muestrasMarcelaElevenLabs, usadoMes } from '@/lib/elevenlabs.server';
import { agenteLyaPrueba, cargarArchivoConversacionLya, contextoAgente, conversacion, comprobarEnsayoLya, prepararAgenteLyaPrueba, sincronizarAgente, urlFirmada } from '@/lib/agente.server';
import { TEXTO_CONSENTIMIENTO_LLAMADA, TEXTO_PRUEBA_LYA, VERSION_CONSENTIMIENTO_LLAMADA } from '@/lib/agente-consentimiento';
import { VERSION_CONSENTIMIENTO_MEMORIA } from '@/lib/memoria-lya-consentimiento';
import { leerMemoriasPersonalesAura } from '@/lib/neo4j-aura.server';
import { contextoAgentConnectParaLya } from '@/lib/agent-connect.server';
import { esRamaConDatosDePrueba, titularMemoriaAura } from '@/lib/silicon-entorno.server';
import { emitirPermisoAdjuntoLya, verificarPermisoAdjuntoLya } from '@/lib/lya-adjunto-permiso.server';
import { formatoAdjuntoLya } from '@/lib/lya-chat';
import { AVISO_DUO, VERSION_DUO, VOZ_LYA } from '@/lib/salon-voz';
import { verificarDuo, perfilDuo, verificarLyaHabitual } from '@/lib/agente.server';

export const sesionSalon = createServerFn({method:'POST'}).middleware([requireUser])
  .inputValidator(z.discriminatedUnion('accion',[
    z.object({accion:z.literal('comprobar')}).strict(),
    z.object({accion:z.literal('llamar'),aceptado:z.literal(true),version:z.literal(VERSION_DUO)}).strict(),
  ]))
  .handler(async({context,data})=>{
    // El dúo autorizado puede usarse desde la cabina publicada por miembros
    // autenticados. Las herramientas de ensayo siguen protegidas en iniciarAgente.
    const llamar=data.accion==='llamar';
    const entidades=()=>context.getBase44().asServiceRole.entities;
    const saldo=async()=>TOPE_AGENTE_SEG_MES-await usadoMes(entidades(),'agente');
    const info=await verificarDuo(saldo,llamar).catch(()=>({estado:'consulta'}));
    if(!llamar || !info.signed_url)return {estado:info.estado, ...(info.ajustes && { ajustes:info.ajustes })};
    await entidades().ConsentimientoLlamada.create({
      user_id:context.user.id,finalidad:'llamada_privada_lya',version:VERSION_DUO,texto:AVISO_DUO,
      aceptado:true,incluyo_memoria_personal:false,incluyo_agent_connect:false,proveedor:'elevenlabs',momento:ahoraIso(),
    });
    return {disponible:true,signed_url:info.signed_url,variables:{},voz:'duo'};
  });

const config = async sr => (await sr.entities.AgenteConfig.list('-updated_date', 1))[0] ?? null;
const espera = ms => new Promise(r => setTimeout(r, ms));
const alcanceAdjuntos = request => esRamaConDatosDePrueba(request) ? 'datos-prueba' : 'app';

export const estadoVozPruebaLya = createServerFn({ method: 'GET' }).middleware([requireUser])
  .handler(async ({ context }) => {
    const habitual = await config(context.getBase44().asServiceRole);
    const vozHabitual = Boolean(habitual?.activo && habitual.agent_id && habitual.voice_id===VOZ_LYA && claveElevenLabs());
    if (context.user.role !== 'admin') return { enPruebas: false, vozHabitual };
    if (!esRamaConDatosDePrueba(getRequest())) return { enPruebas: false, vozHabitual, configurada: Boolean(claveElevenLabs()) };
    return {
      enPruebas: true,
      vozHabitual,
      configurada: Boolean(claveElevenLabs()),
      perfil: claveElevenLabs() ? await comprobarEnsayoLya().then(r => r.perfil).catch(() => ({ listo: false })) : null,
    };
  });

export const buscarMuestraMarcela = createServerFn({ method: 'GET' }).middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context);
    if (!claveElevenLabs()) return { estado: 'sin_clave', muestras: [] };
    return { estado: 'consultada', muestras: await muestrasMarcelaElevenLabs() };
  });

export const prepararPruebaLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .handler(async ({ context }) => {
    assertAdmin(context);
    const ensayo = esRamaConDatosDePrueba(getRequest());
    const c = ensayo ? null : await config(context.getBase44().asServiceRole);
    if ((!ensayo && !c?.voice_id) || !claveElevenLabs()) return { ok: false, mensaje: 'Configura la voz de Lya y la clave de ElevenLabs.' };
    try {
      const id = await prepararAgenteLyaPrueba(ensayo);
      if (!id) return { ok: false, mensaje: 'Revisa la voz original y los permisos del agente de prueba en ElevenLabs.' };
      return { ok: true };
    } catch (error) {
      return { ok: false, mensaje: error.proveedorStatus
        ? `No se pudo preparar Lya. ElevenLabs respondió ${error.proveedorStatus}.`
        : 'No se pudo preparar la versión de prueba de Lya.' };
    }
  });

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
  .validator(z.object({ aceptado: z.literal(true), version: z.literal(VERSION_CONSENTIMIENTO_LLAMADA), usar_memoria: z.boolean().default(false), usar_agent_connect: z.boolean().default(false), probar_herramientas: z.boolean().default(false) }))
  .handler(async ({ data, context }) => {
  if (data.probar_herramientas) assertAdmin(context);
  const sr = context.getBase44().asServiceRole;
  const pruebaEnRama = data.probar_herramientas && esRamaConDatosDePrueba(getRequest());
  const c = pruebaEnRama ? null : await config(sr);
  if (!claveElevenLabs()) return { disponible: false, motivo: 'La conexión de voz con ElevenLabs está sin configurar.' };
  if (!pruebaEnRama && (!c?.activo || !c.agent_id)) {
    return { disponible: false, motivo: 'El agente de voz está apagado por ahora.' };
  }
  if (!data.probar_herramientas && !await verificarLyaHabitual(c).catch(()=>false)) {
    return { disponible: false, motivo: 'No pude verificar la voz individual de Lya. Revisa su perfil en Radio Ops. Alfi participa en la cabina del dúo.' };
  }
  if (await usadoMes(sr.entities, 'agente') >= TOPE_AGENTE_SEG_MES) return { disponible: false, motivo: 'Se usaron todos los minutos del agente de este mes.' };
  const agente = data.probar_herramientas ? await comprobarEnsayoLya().then(r => r.id).catch(() => null) : c?.agent_id;
  if (!agente) return { disponible: false, motivo: 'No se pudo verificar la voz original de Lya y sus herramientas. Revisa el agente de prueba antes de llamar.' };
  const neo4jCredentials = {
    uri: secrets.get('NEO4J_URI'),
    database: secrets.get('NEO4J_DATABASE'),
    username: secrets.get('NEO4J_USERNAME'),
    password: secrets.get('NEO4J_PASSWORD'),
  };
  const auraConfigurada = Object.values(neo4jCredentials).every(value => typeof value === 'string' && value.trim());
  let memoriasPersonales = [];
  let mensajesAgentConnect = [];
  if (!data.probar_herramientas && data.usar_memoria && auraConfigurada) {
    const [consentimiento] = await sr.entities.ConsentimientoMemoriaLya.filter({ user_id: context.user.id }, '-momento', 1);
    if (consentimiento?.aceptado && consentimiento.version === VERSION_CONSENTIMIENTO_MEMORIA) {
      memoriasPersonales = await leerMemoriasPersonalesAura(neo4jCredentials, titularMemoriaAura(context.user.id, getRequest()), 6) || [];
      const [vigente] = await sr.entities.ConsentimientoMemoriaLya.filter({ user_id: context.user.id }, '-momento', 1);
      if (!vigente?.aceptado || vigente.version !== VERSION_CONSENTIMIENTO_MEMORIA) memoriasPersonales = [];
    }
  }
  if (!data.probar_herramientas && data.usar_agent_connect && auraConfigurada) {
    const mensajes = await contextoAgentConnectParaLya(context, neo4jCredentials);
    mensajesAgentConnect = Array.isArray(mensajes) ? mensajes : [];
  }
  const [signed_url, contextoInicial] = await Promise.all([
    urlFirmada(agente),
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
  await sr.entities.ConsentimientoLlamada.create({
    user_id: context.user.id,
    finalidad: 'llamada_privada_lya',
    version: VERSION_CONSENTIMIENTO_LLAMADA,
    texto: data.probar_herramientas ? `${TEXTO_CONSENTIMIENTO_LLAMADA} ${TEXTO_PRUEBA_LYA}` : TEXTO_CONSENTIMIENTO_LLAMADA,
    aceptado: true,
    incluyo_memoria_personal: memoriasPersonales.length > 0,
    incluyo_agent_connect: mensajesAgentConnect.length > 0,
    proveedor: 'elevenlabs',
    momento: ahoraIso(),
  });
  const adjuntos = await emitirPermisoAdjuntoLya({
    url: signed_url, usuario: context.user.id, alcance: alcanceAdjuntos(getRequest()),
    clave: claveElevenLabs(), duracion: MAX_LLAMADA_SEG,
  });
  if (pruebaEnRama) {
    contexto += '\nEstudio de prueba durante la llamada. Si el oyente pide investigar un tema para un podcast, utiliza la herramienta web con el tema público. Al terminar la lectura, guíalo a Podcast y Fuentes de la llamada, donde puede revisar el guion, elegir dos voces y confirmar el uso de caracteres. Para oír el montaje sin colgar, puede pulsar Escuchar en privado y después Volver a conversar. No afirmes que has generado o guardado un capítulo. La persona realiza esas acciones en el estudio.';
  }
  return { disponible: true, signed_url, adjuntos, herramientas: data.probar_herramientas, lecturaDiferida: pruebaEnRama, variables: { nombre: (context.user.full_name || 'oyente').split(' ')[0], hora, contexto } };
});

export const cargarAdjuntoPrivadoLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.instanceof(FormData))
  .handler(async ({ data, context }) => {
    const id = await verificarPermisoAdjuntoLya({
      permiso: data.get('permiso'), usuario: context.user.id, alcance: alcanceAdjuntos(getRequest()), clave: claveElevenLabs(),
    });
    if (!id) return { ok: false, estado: 'sesion_invalida', mensaje: 'Abre una nueva llamada con Lya para adjuntar archivos.' };
    const archivo = data.get('archivo');
    if (!(archivo instanceof File)) return { ok: false, estado: 'formato', mensaje: 'Selecciona un archivo para adjuntar.' };
    try {
      const formato = formatoAdjuntoLya(archivo);
      const textoPreparado = formato.modo === 'texto' && archivo.type === 'text/plain';
      const nativo = formato.modo === 'nativo' && archivo.type === formato.mime;
      if (!textoPreparado && !nativo) return { ok: false, estado: 'formato', mensaje: 'Prepara el archivo como PDF, imagen o texto.' };
    } catch (error) {
      return { ok: false, estado: 'formato', mensaje: error.message };
    }
    try {
      return { ok: true, id: await cargarArchivoConversacionLya(id, archivo) };
    } catch (error) {
      const estado = Number.isInteger(error.proveedorStatus) ? error.proveedorStatus
        : error.estadoCarga ?? (error instanceof SyntaxError ? 'respuesta_invalida' : error.name === 'TimeoutError' ? 'tiempo_agotado' : 'sin_respuesta');
      const mensaje = estado === 413 || estado === 422
        ? 'ElevenLabs rechazó el archivo por tamaño o formato.'
        : 'ElevenLabs no pudo adjuntar el archivo a esta llamada.';
      return { ok: false, estado, mensaje };
    }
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
    if (!conv?.agent_id) return { segundos: 0 };
    const duo=context.user.role==='admin' && esRamaConDatosDePrueba(getRequest()) && (conv.agent_id===perfilDuo().agente || await esAgenteCabina(conv.agent_id));
    if (!duo && conv.agent_id !== c?.agent_id) {
      if (context.user.role !== 'admin' || conv.agent_id !== await agenteLyaPrueba().catch(() => null)) return { segundos: 0 };
    }
    const segundos = Math.ceil(conv.metadata?.call_duration_secs || 0);
    await sr.entities.ConsumoProveedor.create({ proveedor: 'elevenlabs', producto: 'agente', modelo: 'elevenagents', unidades: segundos, mes: diaSantiago().slice(0, 7), referencia: data.conversation_id, detalle: duo?'Cabina · Lya y Alfi':'Llamada con Orbital · Agent Connect', actor: firma(context.user), momento: ahoraIso() });
    return { segundos };
  });
