import { createFileRoute } from '@tanstack/react-router';
import { construirParrilla, ZONA_ORBITAL } from '@/lib/orbital-parrilla';

const headers = { 'cache-control': 'private, no-store' };
const error = (status, code, message) => Response.json({
  code, message, correlationId: crypto.randomUUID(), retryable: status !== 404,
}, { status, headers });

export const Route = createFileRoute('/api/public/station/$stationId/schedule')({
  server: { handlers: { GET: async ({ params, context }) => {
    if (params.stationId !== 'orbital') return error(404, 'NOT_FOUND', 'Estación no disponible.');
    try {
      const tabla = context.getBase44().asServiceRole.entities.ProgramaRadio;
      const programas = await tabla.filter({ estado: 'publicado' }, 'hora_inicio', 200, 0,
        ['id', 'nombre', 'dias', 'hora_inicio', 'hora_fin']);
      const slots = construirParrilla(programas);
      return Response.json({ stationId: 'orbital', timezone: ZONA_ORBITAL, slots }, { headers });
    } catch (e) {
      return e.status === 429 ? error(429, 'RATE_LIMITED', 'Se alcanzó el límite de solicitudes.')
        : error(503, 'UNAVAILABLE', 'Parrilla no disponible.');
    }
  } } },
});
