import { createFileRoute } from '@tanstack/react-router';
import { respuestaEpisodio } from '@/lib/escucha-publica.server';

export const Route = createFileRoute('/api/public/episodes/$slug')({
  server: { handlers: { GET: ({ request, params, context }) =>
    respuestaEpisodio(context.getBase44().asServiceRole.entities, params.slug, new URL(request.url).origin) } },
});
