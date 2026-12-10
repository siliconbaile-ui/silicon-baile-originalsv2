import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { diaSantiago } from '@/lib/fechas';
import { MAX_AUDIO_BYTES } from '@/lib/radio-constantes';

import { archivoParaRevision } from '@/lib/escucha-publica.server';

export const obtenerAudioRevision = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{6,64}$/) }))
  .handler(async ({ data, context }) => {
    const sr = context.getBase44().asServiceRole;
    const archivo = await archivoParaRevision(sr.entities, context.user, data.id);
    if (!archivo) throw new Error('Esta versión no está disponible para revisión.');
    const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: archivo.file_uri, expires_in: 120 });
    return { url: signed_url };
  });

const Huella = z.string().regex(/^[a-f0-9]{64}$/);

export const listArchivos = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [] };
  return { forbidden: false, items: await context.getBase44().entities.ArchivoAudio.list('-created_date', 200) };
});

export const buscarHuella = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({ sha256: Huella })).handler(async ({ data, context }) => {
  assertAdmin(context);
  const [igual] = await context.getBase44().entities.ArchivoAudio.filter({ sha256: data.sha256 }, '-created_date', 1);
  return igual ? { titulo: igual.titulo } : null;
});

export const registrarArchivo = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({
  titulo: z.string().trim().min(1).max(120), autoria: z.string().trim().max(120).optional(), coleccion: z.string().trim().max(80).optional(), descripcion: z.string().trim().max(600).optional(),
  file_uri: z.string().min(1).max(600), nombre_original: z.string().max(200), mime: z.string().max(80).regex(/^audio\//), tamano_bytes: z.number().int().positive().max(MAX_AUDIO_BYTES),
  duracion_seg: z.number().positive().max(86400).nullish(), sha256: Huella,
})).handler(async ({ data, context }) => {
  assertAdmin(context);
  const table = context.getBase44().entities.ArchivoAudio;
  const [igual] = await table.filter({ sha256: data.sha256 }, '-created_date', 1);
  if (igual) throw new Error(`Este original ya está importado como «${igual.titulo}».`);
  const saved = await table.create({ ...data, duracion_seg: data.duracion_seg ?? undefined, coleccion: data.coleccion || 'SiliconBaile Originals', derechos: 'sin_verificar', en_catalogo: false, importado_por: firma(context.user) });
  return { id: saved.id };
});

export const updateArchivo = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({
  id: z.string().min(1).max(64), derechos: z.enum(['sin_verificar', 'autorizado', 'denegado']), evidencia: z.string().trim().max(500).optional(), en_catalogo: z.boolean(),
})).handler(async ({ data, context }) => {
  assertAdmin(context);
  const table = context.getBase44().entities.ArchivoAudio;
  const prev = await table.get(data.id);
  if (data.en_catalogo && data.derechos !== 'autorizado') throw new Error('Solo un original autorizado puede entrar al catálogo.');
  const patch = { derechos: data.derechos, en_catalogo: data.derechos === 'autorizado' && data.en_catalogo };
  if (data.derechos !== prev.derechos) {
    if (!data.evidencia) throw new Error('Para cambiar los derechos, deja la evidencia: autorización, licencia o motivo.');
    patch.evidencia_derechos = `${diaSantiago()} · ${firma(context.user)}: ${data.evidencia}`;
  }
  await table.update(data.id, patch);
  return { id: data.id };
});

// First 15 s of real playback by an admin through the universal player: evidence that the original plays as imported.
export const registrarReproduccion = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: z.string().min(1).max(64), segundos: z.number().min(0).max(86400), navegador: z.string().max(200) }))
  .handler(async ({ data, context }) => {
    if (context.user.role !== 'admin') return { registrada: false };
    const e = context.getBase44().entities;
    const archivo = await e.ArchivoAudio.get(data.id);
    if (archivo.derechos !== 'autorizado' || archivo.reproduccion_verificada_en) return { registrada: false };
    const momento = ahoraIso();
    const actor = firma(context.user);
    const detalle = `${Math.round(data.segundos)} s reproducidos en el reproductor universal (${data.navegador}). Se sirvió el archivo importado, huella SHA-256 ${archivo.sha256}, sin regenerar.`;
    const previas = await e.ArchivoAudio.filter({ reproduccion_verificada_en: { $exists: true } }, '-created_date', 1);
    await e.ArchivoAudio.update(archivo.id, { reproduccion_verificada_en: momento, reproduccion_detalle: `${actor}: ${detalle}` });
    await Promise.all([
      e.EventoEstacion.create({ tipo: 'prueba_reproduccion', titulo: `Reproducción verificada · ${archivo.titulo}`, detalle, severidad: 'info', estado: 'registrada', momento, referencia: archivo.id, actor }),
      e.BitacoraEntrada.create({
        fecha: diaSantiago(), momento, tipo: previas.length ? 'avance' : 'hito', procedencia: 'prueba_realizada', origen: 'automatico', proyecto: 'siliconbaile-originals', actor, referencia: 'SB-C-03', detalle,
        titulo: previas.length ? `Reproducción verificada: ${archivo.titulo}` : `Primera reproducción verificable de un original autorizado: ${archivo.titulo}`,
        siguiente_accion: previas.length ? '' : 'Publicar el bloque en la parrilla para que entre a la señal propia.',
      }),
    ]);
    return { registrada: true };
  });