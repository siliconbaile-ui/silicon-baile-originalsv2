import { createFileRoute } from '@tanstack/react-router';
import { respuestaEnsayoOrbital } from '@/lib/orbital-ensayo.server';

export const Route = createFileRoute('/api/radio/ensayo')({
  server: { handlers: { GET: ({ request, context }) => {
    const params = new URL(request.url).searchParams;
    return respuestaEnsayoOrbital(request, context, {
      segmento: params.get('segmento'), session: params.get('sesion'), drill: params.get('fallo'),
    });
  } } },
});
