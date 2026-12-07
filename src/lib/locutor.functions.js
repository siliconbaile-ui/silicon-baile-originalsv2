import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { diaSantiago } from '@/lib/fechas';
import { MODELOS_LOCUTOR, TOPE_CARACTERES_MES } from '@/lib/elevenlabs-constantes';
import { claveElevenLabs, vozElevenLabs } from '@/lib/elevenlabs.server';
import { configLocutor, huella, textoLocucion } from '@/lib/locutor.server';


// Public: listeners only send the id of an authorized catalog track. The text comes from published data and each
// distinct voice-over is generated once and cached, so cost is bounded by grid × catalog and by the monthly cap.
export const prepararLocucion = createServerFn({ method: 'POST' }).inputValidator(z.object({ archivo_id: z.string().regex(/^[A-Za-z0-9_-]{6,64}$/) })).handler(async ({ data, context }) => {
  const sr = context.getBase44().asServiceRole;
  const config = await configLocutor(sr);
  if (!config?.activo || !config.voice_id || !claveElevenLabs()) return null;
  const archivo = await sr.entities.ArchivoAudio.get(data.archivo_id).catch(error => { if (error.status === 404) return null; throw error; });
  if (!archivo || archivo.derechos !== 'autorizado' || !archivo.en_catalogo) return null;
  const programas = await sr.entities.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 100);
  const { texto, programa_id } = textoLocucion(programas, archivo);
  const clave = await huella(`${config.voice_id}|${config.modelo}|${texto}`);
  const [hecha] = await sr.entities.Locucion.filter({ clave }, '-created_date', 1);
  if (hecha) { await sr.entities.Locucion.update(hecha.id, { reproducciones: (hecha.reproducciones || 0) + 1 }); return { id: hecha.id, texto }; }
  const mes = diaSantiago().slice(0, 7);
  const { rows } = await sr.entities.ConsumoProveedor.aggregate({ query: { mes, producto: 'voz' }, groupBy: 'producto', sum: ['unidades'] });
  if ((rows[0]?.sum_unidades ?? 0) + texto.length > TOPE_CARACTERES_MES) return null;
  const audio = await vozElevenLabs({ texto, voiceId: config.voice_id, modelo: config.modelo });
  const { file_uri } = await sr.integrations.Core.UploadPrivateFile({ file: new File([audio], `locucion-${clave.slice(0, 16)}.mp3`, { type: 'audio/mpeg' }) });
  const nueva = await sr.entities.Locucion.create({ clave, texto, programa_id, archivo_id: archivo.id, file_uri, voice_id: config.voice_id, modelo: config.modelo, caracteres: texto.length, reproducciones: 1 });
  await sr.entities.ConsumoProveedor.create({ proveedor: 'elevenlabs', producto: 'voz', modelo: config.modelo, unidades: texto.length, mes, referencia: 'locucion', archivo_id: archivo.id, detalle: `Locución · ${archivo.titulo}`, actor: 'Locutor automático', momento: ahoraIso() });
  return { id: nueva.id, texto };
});

export const guardarLocutor = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ activo: z.boolean(), voice_id: z.string().min(1).max(64), voz_nombre: z.string().max(120), modelo: z.enum(MODELOS_LOCUTOR.map(([id]) => id)) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const e = context.getBase44().entities;
    const prev = await configLocutor(context.getBase44());
    const patch = { ...data, actualizado_por: firma(context.user) };
    if (prev) await e.LocutorConfig.update(prev.id, patch); else await e.LocutorConfig.create(patch);
    return { ok: true };
  });