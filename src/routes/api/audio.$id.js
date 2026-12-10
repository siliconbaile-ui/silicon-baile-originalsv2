import { createFileRoute } from '@tanstack/react-router';
import { servirAudioPublico } from '@/lib/escucha-publica.server';

export const Route = createFileRoute('/api/audio/$id')({
  server: { handlers: { GET: ({ request, params, context }) =>
    servirAudioPublico(context.getBase44().asServiceRole, params.id, request) } },
});
