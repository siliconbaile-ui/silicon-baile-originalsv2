import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { diaSantiago } from '@/lib/fechas';
import { MODELO_TRANSCRIPCION, TERMINOS_CLAVE, TOPE_TRANSCRIPCION_SEG_MES } from '@/lib/elevenlabs-constantes';
import { claveElevenLabs, transcribirElevenLabs, usadoMes } from '@/lib/elevenlabs.server';

export const transcribirArchivo = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{6,64}$/) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    if (!claveElevenLabs()) throw new Error('Falta la clave de ElevenLabs.');
    const sr = context.getBase44().asServiceRole;
    const archivo = await sr.entities.ArchivoAudio.get(data.id);
    if (archivo.derechos === 'denegado') throw new Error('Este archivo tiene derechos denegados.');
    const usado = await usadoMes(sr.entities, 'transcripcion');
    const quedan = TOPE_TRANSCRIPCION_SEG_MES - usado;
    if (quedan <= 0 || (archivo.duracion_seg && archivo.duracion_seg > quedan)) throw new Error(`Supera el tope mensual: quedan ${Math.max(0, Math.round(quedan))} segundos de transcripción este mes.`);
    const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: archivo.file_uri, expires_in: 900 });
    const r = await transcribirElevenLabs({ url: signed_url, modelo: MODELO_TRANSCRIPCION, terminos: TERMINOS_CLAVE });
    const actor = firma(context.user);
    const segundos = Math.ceil(r.audio_duration_secs || archivo.duracion_seg || 0);
    await Promise.all([
      sr.entities.ArchivoAudio.update(archivo.id, { transcripcion: (r.text || '').trim(), transcripcion_idioma: r.language_code || '', transcrito_en: ahoraIso(), transcrito_por: actor }),
      sr.entities.ConsumoProveedor.create({ proveedor: 'elevenlabs', producto: 'transcripcion', modelo: MODELO_TRANSCRIPCION, unidades: segundos, mes: diaSantiago().slice(0, 7), referencia: archivo.id, archivo_id: archivo.id, detalle: `Transcripción · ${archivo.titulo}`, actor, momento: ahoraIso() }),
    ]);
    return { ok: true, segundos };
  });