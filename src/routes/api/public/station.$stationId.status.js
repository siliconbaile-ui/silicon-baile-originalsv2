import { createFileRoute } from '@tanstack/react-router';
import { respuestaEstado } from '@/lib/escucha-publica.server';

export const Route = createFileRoute('/api/public/station/$stationId/status')({
  server: { handlers: { GET: ({ params }) => respuestaEstado(params.stationId) } },
});
