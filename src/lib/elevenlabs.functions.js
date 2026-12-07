import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { diaSantiago } from '@/lib/fechas';
import { MODELO_MUSICA, MODELOS_VOZ, TOPE_CARACTERES_MES, TOPE_MUSICA_SEG_MES } from '@/lib/elevenlabs-constantes';
import { claveElevenLabs, cuentaElevenLabs, guardarGenerado, musicaElevenLabs, vocesElevenLabs, vozElevenLabs } from '@/lib/elevenlabs.server';

const mesActual = () => diaSantiago().slice(0, 7);
const textoHablado = md => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[#*_>`~|]/g, '').replace(/\n{3,}/g, '\n\n').trim();

async function usadoMes(e, producto) {
  const { rows } = await e.ConsumoProveedor.aggregate({ query: { mes: mesActual(), producto }, groupBy: 'producto', sum: ['unidades'] });
  return rows[0]?.sum_unidades ?? 0;
}

export const estadoElevenLabs = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true };
  if (!claveElevenLabs()) return { forbidden: false, configurada: false };
  const e = context.getBase44().entities;
  const [cuenta, voces, voz, musica, recientes, [locutor], locuciones] = await Promise.all([cuentaElevenLabs(), vocesElevenLabs(), usadoMes(e, 'voz'), usadoMes(e, 'musica'), e.ConsumoProveedor.list('-momento', 20), e.LocutorConfig.list('-updated_date', 1), e.Locucion.count({})]);
  return {
    forbidden: false, configurada: true, voces, locuciones,
    locutor: locutor ? { activo: locutor.activo, voice_id: locutor.voice_id, modelo: locutor.modelo, actualizado_por: locutor.actualizado_por } : null,
    cuenta: { plan: cuenta.tier, usados: cuenta.character_count, limite: cuenta.character_limit, reinicio: cuenta.next_character_count_reset_unix },
    mes: { voz, musica, topeVoz: TOPE_CARACTERES_MES, topeMusica: TOPE_MUSICA_SEG_MES },
    recientes: recientes.map(r => ({ id: r.id, producto: r.producto, modelo: r.modelo, unidades: r.unidades, detalle: r.detalle, actor: r.actor, momento: r.momento })),
  };
});

export const generarVozCapitulo = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: z.string().min(1).max(64), voice_id: z.string().min(1).max(64), voz_nombre: z.string().max(120), model_id: z.enum(MODELOS_VOZ.map(m => m.id)) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    if (!claveElevenLabs()) throw new Error('Falta la clave de ElevenLabs.');
    const sr = context.getBase44().asServiceRole;
    const c = await sr.entities.CapituloPodcast.get(data.id);
    if (['aprobado', 'publicado'].includes(c.estado)) throw new Error('Esta versión ya fue aprobada. No se regenera.');
    const texto = textoHablado(c.guion || '');
    const modelo = MODELOS_VOZ.find(m => m.id === data.model_id);
    if (texto.length < 20) throw new Error('Guarda primero un guion de al menos 20 caracteres.');
    if (texto.length > modelo.limite) throw new Error(`El guion tiene ${texto.length} caracteres; ${modelo.nombre} admite ${modelo.limite} por versión.`);
    const usado = await usadoMes(sr.entities, 'voz');
    if (usado + texto.length > TOPE_CARACTERES_MES) throw new Error(`Supera el tope mensual: quedan ${TOPE_CARACTERES_MES - usado} caracteres este mes.`);
    const [audio, cuenta] = await Promise.all([vozElevenLabs({ texto, voiceId: data.voice_id, modelo: modelo.id }), cuentaElevenLabs()]);
    const actor = firma(context.user);
    const archivo = await guardarGenerado(sr, audio, { titulo: `${c.titulo} · voz`, autoria: `${c.startup_nombre} · voz ${data.voz_nombre} (ElevenLabs)`, descripcion: `Voz generada desde el guion con ${modelo.id}.`, nombre: `capitulo-${c.id}-${Date.now()}.mp3`, tier: cuenta.tier, actor });
    await Promise.all([
      sr.entities.CapituloPodcast.update(c.id, { archivo_id: archivo.derechos === 'autorizado' ? archivo.id : c.archivo_id || '' }),
      sr.entities.ConsumoProveedor.create({ proveedor: 'elevenlabs', producto: 'voz', modelo: modelo.id, unidades: texto.length, mes: mesActual(), referencia: c.id, archivo_id: archivo.id, detalle: `Capítulo «${c.titulo}» · voz ${data.voz_nombre}`, actor, momento: ahoraIso() }),
    ]);
    return { archivo_id: archivo.id, autorizado: archivo.derechos === 'autorizado' };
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