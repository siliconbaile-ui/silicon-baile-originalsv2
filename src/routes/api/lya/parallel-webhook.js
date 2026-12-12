import { createFileRoute } from '@tanstack/react-router';
import {
  buscarInvestigacionLya, conciliarInvestigacionLya, entornoInvestigacionLya, secretoWebhookParallelLya,
} from '@/lib/lya-investigacion.server';
import { verificarWebhookParallel } from '@/lib/lya-parallel-task.server';

const estadosFinales = { completed: 'completada', failed: 'fallida', cancelled: 'cancelada' };

export const Route = createFileRoute('/api/lya/parallel-webhook')({
  server: {
    handlers: {
      POST: async ({ request, context }) => {
        const entorno = entornoInvestigacionLya(request);
        if (!entorno) return new Response(null, { status: 404 });
        const secreto = secretoWebhookParallelLya();
        if (!secreto) return new Response(null, { status: 503 });
        const diagnosticar = entorno === 'dev';
        if (diagnosticar) console.info('Lya webhook: recibido');
        const evento = await verificarWebhookParallel(request, secreto);
        if (!evento) {
          if (diagnosticar) console.info(request.headers.has('webhook-signature')
            ? 'Lya webhook: firma o evento rechazado' : 'Lya webhook: sin firma');
          return new Response(null, { status: 401 });
        }
        if (diagnosticar) console.info('Lya webhook: evento verificado');
        try {
          const tabla = context.getBase44().asServiceRole.entities.InvestigacionLya;
          let registro = await buscarInvestigacionLya(tabla, { entorno, proveedor_run_id: evento.runId });
          if (!registro) {
            const reserva = evento.solicitudId && await buscarInvestigacionLya(tabla, {
              entorno, correlacion_proveedor: evento.solicitudId, estado: 'iniciando',
            });
            if (!reserva) {
              if (diagnosticar) console.info('Lya webhook: sin encargo asociado');
              return new Response(null, { status: 204 });
            }
            // Recover even if Base44 timed out after Parallel accepted the run.
            await tabla.updateMany({ id: reserva.id, entorno, estado: 'iniciando', correlacion_proveedor: evento.solicitudId }, {
              $set: { estado: 'en_curso', proveedor_run_id: evento.runId },
            });
            registro = await buscarInvestigacionLya(tabla, { id: reserva.id, entorno, proveedor_run_id: evento.runId });
            if (!registro) return new Response(null, { status: 503 });
          }
          if (evento.solicitudId && evento.solicitudId !== registro.correlacion_proveedor) return new Response(null, { status: 204 });
          // Record authentic receipt separately so a transient provider failure cannot hide delivery.
          if (!registro.evento_proveedor && (registro.estado === 'en_curso' || registro.estado === estadosFinales[evento.estado])) {
            await tabla.updateMany({
              id: registro.id, entorno, proveedor_run_id: evento.runId, estado: registro.estado, evento_proveedor: null,
            }, { $set: { evento_proveedor: evento.eventoId } });
          }
          const final = registro.estado === 'en_curso'
            ? await conciliarInvestigacionLya(tabla, registro, 'webhook', evento.eventoId)
            : registro;
          if (diagnosticar && final.estado !== 'en_curso') console.info('Lya webhook: conciliado');
          return new Response(null, { status: final.estado === 'en_curso' ? 503 : 204 });
        } catch (error) {
          if (diagnosticar) console.info('Lya webhook: conciliación pendiente', Number.isInteger(error?.status) ? error.status : '');
          return new Response(null, { status: 503 });
        }
      },
    },
  },
});
