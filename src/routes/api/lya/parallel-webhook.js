import { createFileRoute } from '@tanstack/react-router';
import {
  buscarInvestigacionLya, conciliarInvestigacionLya, entornoInvestigacionLya, secretoWebhookParallelLya,
} from '@/lib/lya-investigacion.server';
import { verificarWebhookParallel } from '@/lib/lya-parallel-task.server';

export const Route = createFileRoute('/api/lya/parallel-webhook')({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        const entorno = entornoInvestigacionLya(request);
        if (!entorno) return new Response(null, { status: 404 });
        const secreto = secretoWebhookParallelLya();
        if (!secreto) return new Response(null, { status: 503 });
        const evento = await verificarWebhookParallel(request, secreto);
        if (!evento) {
          if (entorno === 'dev' && request.headers.has('webhook-signature')) console.info('Lya webhook: firma o evento rechazado');
          return new Response(null, { status: 401 });
        }
        try {
          const tabla = context.getBase44().asServiceRole.entities.InvestigacionLya;
          let registro = await buscarInvestigacionLya(tabla, { entorno, proveedor_run_id: evento.runId });
          if (!registro) {
            const reserva = evento.solicitudId && await buscarInvestigacionLya(tabla, {
              entorno, correlacion_proveedor: evento.solicitudId, estado: 'iniciando',
            });
            if (!reserva) return new Response(null, { status: 204 });
            // Recover even if Base44 timed out after Parallel accepted the run.
            await tabla.updateMany({ id: reserva.id, entorno, estado: 'iniciando', correlacion_proveedor: evento.solicitudId }, {
              $set: { estado: 'en_curso', proveedor_run_id: evento.runId },
            });
            registro = await buscarInvestigacionLya(tabla, { id: reserva.id, entorno, proveedor_run_id: evento.runId });
            if (!registro) return new Response(null, { status: 503 });
          }
          if ((evento.solicitudId && evento.solicitudId !== registro.correlacion_proveedor)
            || registro.estado !== 'en_curso' || registro.evento_proveedor === evento.eventoId) return new Response(null, { status: 204 });
          const final = await conciliarInvestigacionLya(tabla, registro, 'webhook', evento.eventoId);
          return new Response(null, { status: final.estado === 'en_curso' ? 503 : 204 });
        } catch (error) {
          if (entorno === 'dev') console.info('Lya webhook: conciliación pendiente', Number.isInteger(error?.status) ? error.status : '');
          return new Response(null, { status: 503 });
        }
      },
    },
  },
});
