import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { diaSantiago } from '@/lib/fechas';
import { MODELO_MUSICA, MODELOS_VOZ, TOPE_CARACTERES_MES, TOPE_MUSICA_SEG_MES, TOPE_TRANSCRIPCION_SEG_MES, TOPE_AGENTE_SEG_MES } from '@/lib/elevenlabs-constantes';
import { claveElevenLabs, cuentaElevenLabs, guardarGenerado, musicaElevenLabs, usadoMes, vocesElevenLabs, vozElevenLabs } from '@/lib/elevenlabs.server';

import { aplicarRevisionPodcast, editaPodcast } from '@/lib/podcast-editorial';
import { medirMp3 } from '@/lib/podcast-master';
import { esPiloto } from '@/lib/bitacora';

const mesActual = () => diaSantiago().slice(0, 7);
const textoHablado = md => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[#*_>`~|]/g, '').replace(/\n{3,}/g, '\n\n').trim();

export const estadoElevenLabs = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true };
  if (!claveElevenLabs()) return { forbidden: false, configurada: false };
  const e = context.getBase44().entities;
  const [cuenta, voces, voz, musica, transcripcion, agenteSeg, recientes, [locutor], locuciones, [agente]] = await Promise.all([cuentaElevenLabs(), vocesElevenLabs(), usadoMes(e, 'voz'), usadoMes(e, 'musica'), usadoMes(e, 'transcripcion'), usadoMes(e, 'agente'), e.ConsumoProveedor.list('-momento', 20), e.LocutorConfig.list('-updated_date', 1), e.Locucion.count({}), e.AgenteConfig.list('-updated_date', 1)]);
  return {
    forbidden: false, configurada: true, voces, locuciones,
    agente: agente ? { activo: agente.activo, agent_id: agente.agent_id, voice_id: agente.voice_id, actualizado_por: agente.actualizado_por } : null,
    locutor: locutor ? { activo: locutor.activo, voice_id: locutor.voice_id, modelo: locutor.modelo, actualizado_por: locutor.actualizado_por } : null,
    cuenta: { plan: cuenta.tier, usados: cuenta.character_count, limite: cuenta.character_limit, reinicio: cuenta.next_character_count_reset_unix },
    mes: { voz, musica, transcripcion, agente: agenteSeg, topeVoz: TOPE_CARACTERES_MES, topeMusica: TOPE_MUSICA_SEG_MES, topeTranscripcion: TOPE_TRANSCRIPCION_SEG_MES, topeAgente: TOPE_AGENTE_SEG_MES },
    recientes: recientes.map(r => ({ id: r.id, producto: r.producto, modelo: r.modelo, unidades: r.unidades, detalle: r.detalle, actor: r.actor, momento: r.momento })),
  };
});

export const generarVozCapitulo = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: z.string().min(1).max(64), revision: z.iso.datetime({ offset: true, local: true }), voice_id: z.string().min(1).max(64), voz_nombre: z.string().max(120), model_id: z.enum(MODELOS_VOZ.map(m => m.id)) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    if (!claveElevenLabs()) throw new Error('Falta la clave de ElevenLabs.');
    const sr = context.getBase44().asServiceRole;
    const c = await sr.entities.CapituloPodcast.get(data.id);
    if (esPiloto(c)) throw new Error('Usa el estudio privado de dos voces para este piloto.');
    if (!editaPodcast(c) || c.updated_date !== data.revision) throw new Error('La versión cambió o está en revisión. Recarga antes de generar.');
    const texto = textoHablado(c.guion || '');
    const modelo = MODELOS_VOZ.find(m => m.id === data.model_id);
    if (texto.length < 20) throw new Error('Guarda primero un guion de al menos 20 caracteres.');
    if (texto.length > modelo.limite) throw new Error(`El guion tiene ${texto.length} caracteres; ${modelo.nombre} admite ${modelo.limite} por versión.`);
    const usado = await usadoMes(sr.entities, 'voz');
    if (usado + texto.length > TOPE_CARACTERES_MES) throw new Error(`Supera el tope mensual: quedan ${TOPE_CARACTERES_MES - usado} caracteres este mes.`);
    const cuenta = await cuentaElevenLabs();
    const audio = await vozElevenLabs({ texto, voiceId: data.voice_id, modelo: modelo.id });
    const actor = firma(context.user);
    const consumo = await sr.entities.ConsumoProveedor.create({
      proveedor: 'elevenlabs', producto: 'voz', modelo: modelo.id, unidades: texto.length, mes: mesActual(),
      referencia: c.id, detalle: `Capítulo «${c.titulo}» · voz ${data.voz_nombre}`, actor, momento: ahoraIso(),
    });
    const duracion_seg = medirMp3(audio);
    const archivo = await guardarGenerado(sr, audio, {
      titulo: `${c.titulo} · voz`, autoria: `${c.startup_nombre} · voz ${data.voz_nombre} (ElevenLabs)`,
      descripcion: `Voz generada desde el guion con ${modelo.id}.`, nombre: `capitulo-${c.id}-${Date.now()}.mp3`,
      tier: cuenta.tier, actor, duracion_seg,
    });
    await sr.entities.ConsumoProveedor.update(consumo.id, { archivo_id: archivo.id });
    const autorizado = archivo.derechos === 'autorizado';
    const asignado = autorizado && await aplicarRevisionPodcast(sr.entities.CapituloPodcast, c, { archivo_id: archivo.id });
    return { archivo_id: archivo.id, autorizado, asignado, duracion_seg };
  });

export const generarMusica = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ titulo: z.string().trim().min(2).max(120), prompt: z.string().trim().min(10).max(2000), segundos: z.number().int().min(10).max(300), instrumental: z.boolean() }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    if (!claveElevenLabs()) throw new Error('Falta la clave de ElevenLabs.');
    const sr = context.getBase44().asServiceRole;
    const usado = await usadoMes(sr.entities, 'musica');
    if (usado + data.segundos > TOPE_MUSICA_SEG_MES) throw new Error(`Supera el tope mensual: quedan ${TOPE_MUSICA_SEG_MES - usado} segundos de música este mes.`);
    const [audio, cuenta] = await Promise.all([musicaElevenLabs({ prompt: data.prompt, segundos: data.segundos, instrumental: data.instrumental, modelo: MODELO_MUSICA }), cuentaElevenLabs()]);
    const actor = firma(context.user);
    const archivo = await guardarGenerado(sr, audio, { titulo: data.titulo, autoria: 'SiliconBaile · Eleven Music', descripcion: data.prompt, nombre: `musica-${Date.now()}.mp3`, tier: cuenta.tier, actor });
    await sr.entities.ConsumoProveedor.create({ proveedor: 'elevenlabs', producto: 'musica', modelo: MODELO_MUSICA, unidades: data.segundos, mes: mesActual(), archivo_id: archivo.id, detalle: data.titulo, actor, momento: ahoraIso() });
    return { archivo_id: archivo.id, autorizado: archivo.derechos === 'autorizado' };
  });
