import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ahoraIso, assertAdmin, firma } from '@/lib/admin.server';

export const listEventos = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [] };
  return { forbidden: false, items: await context.getBase44().entities.EventoEstacion.list('-momento', 100) };
});

export const registrarEvento = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ tipo: z.enum(['contingencia', 'emision', 'mantenimiento']), severidad: z.enum(['info', 'aviso', 'critica']), titulo: z.string().trim().min(1).max(140), detalle: z.string().trim().max(1000).optional() }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const saved = await context.getBase44().entities.EventoEstacion.create({ ...data, estado: data.tipo === 'contingencia' ? 'abierta' : 'registrada', momento: ahoraIso(), actor: firma(context.user) });
    return { id: saved.id };
  });

export const resolverEvento = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: z.string().min(1).max(64), resolucion: z.string().trim().min(1).max(600) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const table = context.getBase44().entities.EventoEstacion;
    const prev = await table.get(data.id);
    if (prev.estado !== 'abierta') throw new Error('Esta contingencia ya está cerrada.');
    await table.update(data.id, { estado: 'resuelta', resuelta_en: ahoraIso(), resolucion: `${firma(context.user)}: ${data.resolucion}` });
    return { id: data.id };
  });