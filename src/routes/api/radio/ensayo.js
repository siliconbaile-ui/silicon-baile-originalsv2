import { createFileRoute } from '@tanstack/react-router';
import { esEnsayoOrbital } from '@/lib/orbital-entorno.server';
import { respuestaEnsayo } from '@/lib/orbital-senal-ensayo';

export const Route = createFileRoute('/api/radio/ensayo')({
  server: { handlers: { GET: ({ request }) => {
    if (!esEnsayoOrbital(request)) return new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } });
    return respuestaEnsayo(new URL(request.url).searchParams.get('segmento'));
  } } },
});
