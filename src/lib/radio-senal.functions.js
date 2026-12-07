import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';
import { comprobarSenal } from '@/lib/radio-senal.server';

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
  const e = context.getBase44().entities;
  const [senal] = await e.SenalRadio.list('-updated_date', 1);
  if (!senal || (!senal.url_stream && !senal.url_estado)) throw new Error('Configura primero la URL de escucha o la API de estado.');
  const r = await comprobarSenal(senal);
  const momento = ahoraIso();
  await e.SenalRadio.update(senal.id, { estado: r.estado, ultima_verificacion: momento, detalle_verificacion: r.detalle_verificacion, oyentes: r.oyentes ?? undefined, cors_ok: r.cors_ok, ahora_suena: r.ahora_suena, url_stream: r.url_stream });
  await e.EventoEstacion.create({
    tipo: 'verificacion', titulo: r.estado === 'verificada' ? 'Señal común verificada' : 'La señal común no pasó la verificación', detalle: r.detalle_verificacion,
    severidad: r.estado === 'verificada' ? 'info' : 'aviso', estado: 'registrada', momento, actor: firma(context.user),
  });
  return { estado: r.estado, detalle: r.detalle_verificacion };
});