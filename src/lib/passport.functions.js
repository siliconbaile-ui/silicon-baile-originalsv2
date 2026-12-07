import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';

export const ETAPAS = ['Idea', 'Pre-seed', 'Seed', 'Early', 'Growth'];
const own = context => context.getBase44().entities.StartupPassport.filter({ created_by_id: context.user.id }, '-created_date', 1).then(rows => rows[0] ?? null);

export const getMyPassport = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(({ context }) => own(context));

export const saveMyPassport = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({
    nombre: z.string().trim().min(1).max(60), pais: z.string().trim().min(1).max(45), actividad: z.string().trim().min(1).max(350),
    sector: z.string().trim().max(45).optional(), etapa: z.enum(ETAPAS).optional(), busca: z.string().trim().max(120).optional(),
    sitio_web: z.union([z.literal(''), z.string().trim().url().max(200)]).optional(), visibilidad: z.enum(['privado', 'revision_directorio']),
  }))
  .handler(async ({ data, context }) => {
    const table = context.getBase44().entities.StartupPassport;
    const current = await own(context);
    const saved = current ? await table.update(current.id, data) : await table.create(data);
    // Going back to private withdraws the approved directory card right away: the owner's consent rules.
    if (current && data.visibilidad === 'privado') await context.getBase44().asServiceRole.entities.FichaDirectorio.updateMany({ passport_id: current.id, estado: 'publicada' }, { $set: { estado: 'retirada' } });
    return saved;
  });