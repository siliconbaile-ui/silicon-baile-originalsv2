import { esRamaConDatosDePrueba } from './silicon-entorno.server.js';
import { servirOrigenEditorial } from './orbital-editorial.js';
import { leerMedioOrbital, manifiestoDePrueba } from './orbital-medios.server.js';

export async function respuestaEnsayoOrbital(request, context, { segmento, session, drill }) {
  const headers = { 'cache-control': 'private, no-store' };
  if (!esRamaConDatosDePrueba(request)
    || (drill !== null && drill !== 'primary' && drill !== 'all')
    || (segmento !== null && (typeof segmento !== 'string' || !/^\d{1,12}$/.test(segmento)))
    || (session !== null && (typeof session !== 'string' || session.length > 120))) {
    return new Response(null, { status: 404, headers });
  }
  try {
    const sr = context.getBase44().asServiceRole;
    const manifest = await manifiestoDePrueba(sr.entities);
    return await servirOrigenEditorial(manifest, ref => leerMedioOrbital(sr, ref), { segmento, session, drill });
  } catch { return Response.json({ code: 'ORIGEN_NO_DISPONIBLE' }, { status: 503, headers }); }
}
