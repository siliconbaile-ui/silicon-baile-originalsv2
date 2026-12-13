import { createServerFn } from '@tanstack/react-start';
import { getRequest, setResponseStatus } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { diaSantiago } from '@/lib/fechas';
import { PROCEDENCIAS_MANUALES, TIPO_KEYS } from '@/lib/bitacora-tipos';

import { entradaBitacora, permisoBitacora } from '@/lib/bitacora-piloto.server';
import { borradorSalon, guardarPilotoLya, solicitudSalon } from '@/lib/lya-podcast.server';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';

const adminOnly = context => { if (context.user.role !== 'admin') { setResponseStatus(403); throw Object.assign(new Error('Solo administración.'), { status: 403 }); } };

export const listBitacora = createServerFn({ method: 'GET' }).middleware([requireUser])
  .inputValidator(z.object({ cursor: z.string().max(500).nullish() }))
  .handler(async ({ data, context }) => {
    if (context.user.role !== 'admin') return { items: [], has_more: false, next_cursor: null };
    const page = await context.getBase44().entities.BitacoraEntrada.list({ sort: '-momento', limit: 40, ...(data.cursor ? { cursor: data.cursor } : {}) });
    return { items: page.items, has_more: page.has_more, next_cursor: page.next_cursor ?? null };
  });

export const addBitacora = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({
    tipo: z.enum(TIPO_KEYS), procedencia: z.enum(PROCEDENCIAS_MANUALES.map(([key]) => key)),
    titulo: z.string().trim().min(1).max(140), detalle: z.string().trim().max(2000).optional(),
    referencia: z.string().trim().max(60).optional(), siguiente_accion: z.string().trim().max(300).optional(),
  }))
  .handler(async ({ data, context }) => {
    adminOnly(context);
    const entry = await context.getBase44().entities.BitacoraEntrada.create({
      ...data, fecha: diaSantiago(), momento: new Date().toISOString(), origen: 'manual', proyecto: 'siliconbaile-originals', actor: context.user.full_name || context.user.email,
    });
    return { id: entry.id };
  });

export const guardarBitacora = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(entradaBitacora)
  .handler(({ context, data }) => {
    adminOnly(context);
    return guardarPilotoLya(permisoBitacora(context, getRequest()), data);
  });

// POST también para consultar. Las notas privadas quedan fuera de URLs y páginas prerenderizadas.
export const revisarDestinoSalon = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(solicitudSalon)
  .handler(({ context, data }) => {
    adminOnly(context);
    const request = getRequest();
    if (!esRamaConDatosDePrueba(request)) return { estado: 'entorno' };
    return borradorSalon(permisoBitacora(context, request), data);
  });
