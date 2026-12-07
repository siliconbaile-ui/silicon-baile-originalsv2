import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { verificarYRegistrar } from '@/lib/radio-senal.server';

const https = z.union([z.literal(''), z.string().trim().max(300).regex(/^https:\/\/[^\s]+$/, 'Usa una URL https://')]);

export const getSenal = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, senal: null };
  const [senal] = await context.getBase44().entities.SenalRadio.list('-updated_date', 1);
  return { forbidden: false, senal: senal ?? null };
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