import { createFileRoute } from '@tanstack/react-router';
import { respuestaListaEpisodios } from '@/lib/escucha-publica.server';

export const Route = createFileRoute('/api/public/episodes/')({
  server: { handlers: { GET: ({ request, context }) =>
    respuestaListaEpisodios(context.getBase44().asServiceRole.entities, new URL(request.url).searchParams) } },
});
