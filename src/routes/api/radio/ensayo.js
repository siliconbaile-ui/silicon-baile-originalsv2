import { createFileRoute } from '@tanstack/react-router';
import { esEnsayoOrbital } from '@/lib/orbital-entorno.server';
import { servirOrigenEditorial } from '@/lib/orbital-editorial';
import { leerMedioOrbital, manifiestoDePrueba } from '@/lib/orbital-medios.server';

export const Route = createFileRoute('/api/radio/ensayo')({
  server: { handlers: { GET: async ({ request, context }) => {
    const headers = { 'cache-control': 'private, no-store' };
    if (!esEnsayoOrbital(request)) return new Response(null, { status: 404, headers });
    const params = new URL(request.url).searchParams;
    const drill = params.get('fallo');
    if (drill !== null && drill !== 'primary' && drill !== 'all') return new Response(null, { status: 404, headers });
    try {
      const sr = context.getBase44().asServiceRole;
      const manifest = await manifiestoDePrueba(sr.entities);
      return servirOrigenEditorial(manifest, ref => leerMedioOrbital(sr, ref),
        { segmento: params.get('segmento'), session: params.get('sesion'), drill });
    } catch { return Response.json({ code: 'ORIGEN_NO_DISPONIBLE' }, { status: 503, headers }); }
  } } },
});
