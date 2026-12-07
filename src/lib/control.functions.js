import { createServerFn } from '@tanstack/react-start';
import { setResponseStatus } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ESTADO_KEYS } from '@/lib/control-estados';

const deny = () => { setResponseStatus(403); throw Object.assign(new Error('Solo administración puede cambiar el inventario.'), { status: 403 }); };

export const listComponentes = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [], counts: {} };
  const items = await context.getBase44().entities.ComponenteSilicon.list('codigo', 200);
  const counts = Object.fromEntries(ESTADO_KEYS.map(key => [key, items.filter(item => item.estado === key).length]));
  return { forbidden: false, items, counts };
});

export const updateComponente = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: z.string().min(1).max(64), estado: z.enum(ESTADO_KEYS), bloqueo: z.string().max(400).optional(), nota: z.string().max(400).optional() }))
  .handler(async ({ data, context }) => {
    if (context.user.role !== 'admin') deny();
    const table = context.getBase44().entities.ComponenteSilicon;
    const prev = await table.get(data.id);
    const nota = data.nota?.trim() || '';
    const opens = (prev.estado === 'bloqueado' && data.estado !== 'bloqueado') || (data.estado === 'verificado' && prev.estado !== 'verificado');
    if (opens && !nota) throw new Error('Para desbloquear o verificar, deja una nota de evidencia.');
    const bloqueo = data.estado === 'bloqueado' ? (data.bloqueo?.trim() || '') : '';
    if (data.estado === 'bloqueado' && !bloqueo) throw new Error('Indica el motivo del bloqueo.');
    const patch = { estado: data.estado, bloqueo };
    if (nota) patch.evidencia = `${new Date().toISOString().slice(0, 10)} · ${context.user.full_name || context.user.email}: ${nota}`;
    const saved = await table.update(data.id, patch);
    return { id: saved.id, estado: saved.estado };
  });