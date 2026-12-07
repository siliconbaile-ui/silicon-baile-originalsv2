import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { verificarYRegistrar } from '@/lib/radio-senal.server';
import { ahoraChile, programaEn } from '@/lib/radio-constantes';

const https = z.union([z.literal(''), z.string().trim().max(300).regex(/^https:\/\/[^\s]+$/, 'Usa una URL https://')]);

export const getSenal = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, senal: null, emision: null };
  const sr = context.getBase44().asServiceRole;
  const [senal, archivos, programas] = await Promise.all([
    context.getBase44().entities.SenalRadio.list('-updated_date', 1).then(lista => lista[0] ?? null),
    sr.entities.ArchivoAudio.filter({ derechos: 'autorizado', en_catalogo: true }, '-created_date', 200),
    sr.entities.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 100),
  ]);
  const actual = programaEn(programas, ahoraChile().minuto);
  return { forbidden: false, senal, emision: { pistas: archivos.length, ahora: actual?.nombre ?? '' } };
});

export const saveSenal = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ proveedor: z.enum(['azuracast', 'icecast']), nombre: z.string().trim().max(80).optional(), url_stream: https, url_estado: https, publica: z.boolean() }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const table = context.getBase44().entities.SenalRadio;
    const [prev] = await table.list('-updated_date', 1);
    const mismasUrls = prev && prev.url_stream === data.url_stream && prev.url_estado === data.url_estado && prev.proveedor === data.proveedor;
    const estado = !data.url_stream && !data.url_estado ? 'sin_configurar' : mismasUrls ? prev.estado : 'configurada';
    const fields = { ...data, estado };
    const saved = prev ? await table.update(prev.id, fields) : await table.create(fields);
    return { id: saved.id, estado };
  });

export const verificarSenal = createServerFn({ method: 'POST' }).middleware([requireUser]).handler(async ({ context }) => {
  assertAdmin(context);
  const r = await verificarYRegistrar(context.getBase44().entities, { actor: firma(context.user), momento: ahoraIso() });
  if (!r) throw new Error('Configura primero la URL de escucha o la API de estado.');
  return { estado: r.estado, detalle: r.detalle };
});