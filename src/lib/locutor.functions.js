import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin, firma } from '@/lib/admin.server';
import { MODELOS_LOCUTOR } from '@/lib/elevenlabs-constantes';
import { configLocutor, huella, textoLocucion } from '@/lib/locutor.server';


// Listening can reuse an existing introduction. Generation belongs to a separately authorized production job.
export const prepararLocucion = createServerFn({ method: 'POST' }).inputValidator(z.object({ archivo_id: z.string().regex(/^[A-Za-z0-9_-]{6,64}$/) })).handler(async ({ data, context }) => {
  const sr = context.getBase44().asServiceRole;
  const config = await configLocutor(sr);
  if (!config?.activo || !config.voice_id) return null;
  const archivo = await sr.entities.ArchivoAudio.get(data.archivo_id).catch(error => { if (error.status === 404) return null; throw error; });
  if (!archivo || archivo.derechos !== 'autorizado' || !archivo.en_catalogo) return null;
  const programas = await sr.entities.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 100);
  const { texto, programa_id } = textoLocucion(programas, archivo);
  const clave = await huella(`${config.voice_id}|${config.modelo}|${texto}`);
  const [hecha] = await sr.entities.Locucion.filter({ clave }, '-created_date', 1);
  return hecha ? { id: hecha.id, texto } : null;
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