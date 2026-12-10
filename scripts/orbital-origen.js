import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { servirOrigenEditorial } from '../src/lib/orbital-editorial.js';
import { shaOrbital, verificarManifiesto } from '../src/lib/orbital-manifiesto.js';
import { verificarWav } from '../src/lib/orbital-wav.js';
import { estadoEnsayo, respuestaEnsayo } from '../src/lib/orbital-senal-ensayo.js';

export async function crearOrigenOrbital({ reloj = Date.now, port = 0, intervalo = 200, sobre, cargar } = {}) {
  let heartbeat = reloj();
  const pulso = setInterval(() => { heartbeat = reloj(); }, intervalo);
  const servidor = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (req.method !== 'GET' || url.pathname !== '/orbital') {
      res.writeHead(404);
      res.end();
      return;
    }
    const segmento = url.searchParams.get('segmento');
    const salida = sobre ? await servirOrigenEditorial(sobre, cargar, { now: reloj(), heartbeat, segmento, session: url.searchParams.get('sesion') })
      : respuestaEnsayo(segmento, reloj(), heartbeat);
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
  const [archivo, dir] = process.argv.slice(2);
  if (Boolean(archivo) !== Boolean(dir)) throw Error('Indica la ruta del manifiesto y la carpeta de WAV por huella.');
  const sobre = archivo ? JSON.parse(await readFile(archivo, 'utf8')) : null;
  if (sobre) await verificarManifiesto(sobre);
  const cargar = async ({ sha256 }) => {
    const bytes = await readFile(join(dir, sha256 + '.wav'));
    return await shaOrbital(bytes) === sha256 ? verificarWav(bytes) : null;
  };
  const origen = await crearOrigenOrbital({ port: 8797, sobre, cargar });
  console.log('Origen de ensayo en ' + origen.url);
}
