import { createFileRoute } from '@tanstack/react-router';

// Streams a cached voice-over from private storage, same-origin, so it goes through the player's analyser.
export const Route = createFileRoute('/api/locucion/$id')({
  server: {
    handlers: {
      GET: async ({ request, params, context }) => {
        if (!/^[A-Za-z0-9_-]{6,64}$/.test(params.id)) return new Response('No disponible', { status: 404 });
        const sr = context.getBase44().asServiceRole;
        const loc = await sr.entities.Locucion.get(params.id).catch(error => { if (error.status === 404) return null; throw error; });
        const [permitido] = loc?.archivo_id ? await sr.entities.ArchivoAudio.filter({ id: loc.archivo_id, derechos: 'autorizado', en_catalogo: true }, '-updated_date', 1) : [];
        if (!permitido) return new Response('No disponible', { status: 404 });
        const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: loc.file_uri, expires_in: 120 });
        const range = request.headers.get('range');
        const origen = await fetch(signed_url, { headers: range ? { range } : {} });
        if (!origen.ok) return new Response('El almacenamiento no respondió', { status: 502 });
        const headers = new Headers({ 'content-type': 'audio/mpeg', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' });
        for (const n of ['content-length', 'content-range']) { const v = origen.headers.get(n); if (v) headers.set(n, v); }
        return new Response(origen.body, { status: origen.status, headers });
      },
    },
  },
});