import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { requireUserRoute } from '@/lib/auth-middleware';
import { registrarCambioEstado } from '@/lib/bitacora.server';

const Body = z.object({
  entity_name: z.enum(['ComponenteSilicon', 'CapacidadSilicon']),
  entity_id: z.string().min(1).max(64),
  estado_anterior: z.string().max(40).nullish(),
  estado_nuevo: z.string().min(1).max(40),
  campos: z.array(z.string().max(60)).max(60).optional(),
});

// Called by the "Bitácora" workflows whenever a component or capability changes status.
export const Route = createFileRoute('/api/bitacora-cambio')({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        if (context.user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
        const parsed = Body.safeParse(await request.json());
        if (!parsed.success) return Response.json({ error: 'Invalid body' }, { status: 400 });
        const entry = await registrarCambioEstado(context.getBase44().asServiceRole, parsed.data);
        return Response.json({ ok: true, id: entry.id, tipo: entry.tipo });
      },
    },
  },
});