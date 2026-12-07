import { createFileRoute } from '@tanstack/react-router';
import { requireUserRoute } from '@/lib/auth-middleware';
import { ahoraIso } from '@/lib/admin.server';
import { verificarYRegistrar } from '@/lib/radio-senal.server';

// Called every 15 minutes by the "Vigilancia de la señal" workflow.
export const Route = createFileRoute('/api/senal-vigilancia')({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ context }) => {
        if (context.user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
        const r = await verificarYRegistrar(context.getBase44().asServiceRole.entities, { actor: 'Vigilancia automática', momento: ahoraIso(), soloCambios: true });
        return Response.json(r ?? { omitida: true, motivo: 'Señal sin configurar' });
      },
    },
  },
});