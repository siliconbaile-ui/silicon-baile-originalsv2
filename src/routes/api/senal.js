import { createFileRoute } from '@tanstack/react-router';
import { ahoraChile, programaEn } from '@/lib/radio-constantes';

// App-owned listener stream: one request chains the authorized catalog in the order of the published grid.
// Each listener receives its own response; this is not a shared broadcast output or a 24/7 uptime check.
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
        // Revalidate and sign each original just before it starts on this listener's connection.
        let indice = 0;
        let lector = null;
        let vacias = 0;
        const cuerpo = new ReadableStream({
          async pull(controlador) {
            for (;;) {
              if (!lector) {
                const id = cola[indice % cola.length].id;
                const [permitido] = await sr.entities.ArchivoAudio.filter({ id, derechos: 'autorizado', en_catalogo: true }, '-created_date', 1);
                if (!permitido) {
                  indice += 1;
                  if (++vacias >= cola.length) { controlador.close(); return; }
                  continue;
                }
                const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: permitido.file_uri, expires_in: 120 });
                const origen = await fetch(signed_url);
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
