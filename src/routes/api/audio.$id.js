import { createFileRoute } from '@tanstack/react-router';

const CABECERAS = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'];

// Streams an authorized original from private storage, same-origin, with Range support (seeking and real waveform analysis).
export const Route = createFileRoute('/api/audio/$id')({
  server: {
    handlers: {
      GET: async ({ request, params, context }) => {
        if (!/^[A-Za-z0-9_-]{6,64}$/.test(params.id)) return new Response('No disponible', { status: 404 });
        const sr = context.getBase44().asServiceRole;
        const archivo = await sr.entities.ArchivoAudio.get(params.id).catch(error => { if (error.status === 404) return null; throw error; });
        if (!archivo || archivo.derechos !== 'autorizado') return new Response('No disponible', { status: 404 });
        const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: archivo.file_uri, expires_in: 120 });
        const range = request.headers.get('range');
        const origen = await fetch(signed_url, { headers: range ? { range } : {} });
        if (!origen.ok) return new Response('El almacenamiento no respondió', { status: 502 });
        const headers = new Headers({ 'cache-control': 'private, max-age=0', 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' });
        for (const nombre of CABECERAS) { const valor = origen.headers.get(nombre); if (valor) headers.set(nombre, valor); }
        if (!headers.get('content-type')?.startsWith('audio/')) headers.set('content-type', archivo.mime || 'audio/mpeg');
        return new Response(origen.body, { status: origen.status, headers });
      },
    },
  },
});