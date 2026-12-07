import { createFileRoute } from '@tanstack/react-router';
import { ahoraChile, programaEn } from '@/lib/radio-constantes';

// Orbital Radio's own signal: a single endless MP3 stream served by this app from the authorized catalog, in the
// order of the published grid. A listener tunes in to one URL, so the station never stops between tracks.
export const Route = createFileRoute('/api/senal')({
  server: {
    handlers: {
      GET: async ({ context }) => {
        const sr = context.getBase44().asServiceRole;
        const [programas, catalogo] = await Promise.all([
          sr.entities.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 100),
          sr.entities.ArchivoAudio.filter({ derechos: 'autorizado', en_catalogo: true }, '-created_date', 200),
        ]);
        if (!catalogo.length) return new Response('Sin material autorizado', { status: 404 });
        const bloque = programaEn(programas, ahoraChile().minuto)?.archivos || [];
        const propias = bloque.map(id => catalogo.find(a => a.id === id)).filter(Boolean);
        const cola = [...propias, ...catalogo.filter(a => !bloque.includes(a.id))];
        // Every track is signed before the response opens, so the stream only needs plain fetches while it runs.
        const firmar = () => Promise.all(cola.map(a => sr.integrations.Core.CreateFileSignedUrl({ file_uri: a.file_uri, expires_in: 3600 }))).then(firmas => firmas.map(f => f.signed_url));
        let urls = await firmar();
        let indice = 0;
        let lector = null;
        let vacias = 0;
        const cuerpo = new ReadableStream({
          async pull(controlador) {
            for (;;) {
              if (!lector) {
                if (indice > 0 && indice % cola.length === 0) urls = await firmar();
                const origen = await fetch(urls[indice % cola.length]);
                if (!origen.ok || !origen.body) throw new Error('El almacenamiento no respondió');
                lector = origen.body.getReader();
              }
              const { done, value } = await lector.read();
              if (done) {
                lector = null;
                indice += 1;
                vacias += 1;
                if (vacias > cola.length) throw new Error('El catálogo no entrega audio');
                continue;
              }
              vacias = 0;
              controlador.enqueue(value);
              return;
            }
          },
          cancel() { lector?.cancel().catch(() => {}); },
        });
        return new Response(cuerpo, {
          headers: {
            'content-type': 'audio/mpeg',
            'cache-control': 'no-store',
            'access-control-allow-origin': '*',
            'x-content-type-options': 'nosniff',
          },
        });
      },
    },
  },
});