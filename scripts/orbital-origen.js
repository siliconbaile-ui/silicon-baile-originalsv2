import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { estadoEnsayo, respuestaEnsayo } from '../src/lib/orbital-senal-ensayo.js';

export async function crearOrigenOrbital({ reloj = Date.now, port = 0, intervalo = 200 } = {}) {
  let heartbeat = reloj();
  const pulso = setInterval(() => { heartbeat = reloj(); }, intervalo);
  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method !== 'GET' || url.pathname !== '/orbital') {
      res.writeHead(404);
      res.end();
      return;
    }
    const salida = respuestaEnsayo(url.searchParams.get('segmento'), reloj(), heartbeat);
    res.writeHead(salida.status, Object.fromEntries(salida.headers));
    res.end(Buffer.from(await salida.arrayBuffer()));
  });
  try {
    await new Promise((resolve, reject) => {
      servidor.once('error', reject);
      servidor.listen(port, '127.0.0.1', resolve);
    });
  } catch (error) {
    clearInterval(pulso);
    throw error;
  }
  return { url: 'http://127.0.0.1:' + servidor.address().port + '/orbital',
    estado: () => estadoEnsayo(reloj(), heartbeat),
    pausar: () => clearInterval(pulso),
    cerrar: () => { clearInterval(pulso); return new Promise(resolve => servidor.close(resolve)); } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origen = await crearOrigenOrbital({ port: 8797 });
  console.log('Origen de ensayo en ' + origen.url);
}
