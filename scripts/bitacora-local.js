// QA privado. Ejecutar tras npm run build y npm run preview:sdd, en otra terminal.
// BITACORA_AUDIO señala una carpeta local con 01.mp3 ... 11.mp3. Sin esa
// variable se puede recorrer la app y comprobar el estado de audio ausente.
import { createServer, request } from 'node:http';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { abrirFixture, cuentasStartupFixture } from '../tests/fixtures/base44-local.js';

const host = '127.0.0.1';
// Select a second loopback port to exercise the same entry with test data off.
const ensayo = !process.argv.includes('--sin-ensayo');
const medirRelevo = !ensayo && process.argv.includes('--medir-relevo');
const port = ensayo ? 8797 : 8798;
const origen = 'http://' + host + ':' + port;
const qa = 'qa-local-emisor';
const carpeta = process.env.BITACORA_AUDIO;
if (carpeta && /^[\\/]{2}/.test(carpeta)) throw Error('BITACORA_AUDIO debe ser una carpeta local.');
const raiz = carpeta && await realpath(resolve(carpeta));

// Sólo cambia la cuenta efímera de este proceso. El SDK y el Worker consultan
// la misma identidad ficticia. Nunca se solicita una cuenta de Base44.
Object.assign(cuentasStartupFixture.emisor, { role: 'admin', full_name: 'Bitácora QA local' });
const fixture = await abrirFixture();
const inicio = '<script>try{if(!localStorage.getItem("base44_access_token"))' +
  'localStorage.setItem("base44_access_token","' + qa + '")}finally{document.currentScript.remove()}</script>';

function terminar(res, codigo) {
  if (!res.headersSent) res.writeHead(codigo);
  res.end();
}

async function servirAudio(req, res, nombre) {
  if (!raiz) return terminar(res, 404);
  const ruta = join(raiz, nombre);
  const stat = await lstat(ruta);
  if (!stat.isFile() || stat.size > 16 * 1024 * 1024 || dirname(await realpath(ruta)) !== raiz) return terminar(res, 404);
  const n = stat.size;
  const rango = req.headers.range;
  const partes = /^bytes=(\d*)-(\d*)$/.exec(rango);
  const inicio = partes?.[1] ? Number(partes[1]) : partes?.[2] ? Math.max(n - Number(partes[2]), 0) : 0;
  const fin = partes?.[1] && partes[2] ? Math.min(n - 1, Number(partes[2])) : n - 1;
  res.setHeader('Accept-Ranges', 'bytes');
  if ((rango && !partes?.[1] && !partes?.[2]) || inicio > fin) {
    res.setHeader('Content-Range', 'bytes */' + n);
    return terminar(res, 416);
  }
  const bytes = req.method === 'GET' ? (await readFile(ruta)).subarray(inicio, fin + 1) : null;
  if (rango) res.setHeader('Content-Range', 'bytes ' + inicio + '-' + fin + '/' + n);
  res.writeHead(rango ? 206 : 200, { 'Content-Type': 'audio/mpeg', 'Content-Length': fin - inicio + 1 });
  res.end(bytes);
}

function consultarWorker(req, res) {
  const headers = {
    'Base44-App-Id': 'fixture-sdd-local',
    'Base44-Service-Authorization': 'Bearer fixture-local',
    'Base44-Api-Url': fixture.origin,
    ...(ensayo ? { 'X-Data-Env': 'dev' } : {}),
    'Accept-Encoding': 'identity',
    ...(ensayo ? { Authorization: 'Bearer ' + qa } : {}),
  };
  for (const h of ['accept', 'accept-language', 'range', 'x-tsr-serverfn']) {
    if (req.headers[h]) headers[h] = req.headers[h];
  }
  const worker = request({ hostname: host, port: 8796, method: req.method, path: req.url, headers }, async respuesta => {
    try {
      if (respuesta.headers.location) {
        const destino = new URL(respuesta.headers.location, origen);
        if (destino.origin !== origen) return terminar(res, 403);
        res.setHeader('Location', destino.pathname + destino.search);
      }
      for (const h of ['content-type', 'content-encoding', 'accept-ranges', 'content-range', 'x-tss-serialized', 'x-tss-raw']) {
        if (respuesta.headers[h]) res.setHeader(h, respuesta.headers[h]);
      }
      res.statusCode = respuesta.statusCode;
      respuesta.on('error', () => res.destroy());
      if (req.method !== 'GET' || !respuesta.headers['content-type']?.startsWith('text/html')) {
        respuesta.pipe(res);
        return;
      }
      // La página SSR se hidrata con el mismo token de prueba que Playwright.
      const partes = [];
      for await (const parte of respuesta) partes.push(parte);
      const html = Buffer.concat(partes).toString();
      res.end(ensayo ? html.replace('<head>', '<head>' + inicio) : html);
    } catch { terminar(res, 502); }
  });
  worker.setTimeout(30_000, () => worker.destroy());
  worker.on('error', () => terminar(res, 502));
  res.on('close', () => worker.destroy());
  worker.end();
}

const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'");
  if (req.headers.host !== host + ':' + port || (req.headers.origin && req.headers.origin !== origen)
    || ['cross-site', 'same-site'].includes(req.headers['sec-fetch-site'])
    || (req.headers.authorization && req.headers.authorization !== 'Bearer ' + qa)) return terminar(res, 403);
  if (!['GET', 'HEAD'].includes(req.method)) return terminar(res, 405);
  if (!/^\/(?!\/)/.test(req.url) || /[%\\]/.test(req.url.split('?')[0])) return terminar(res, 400);
  const url = new URL(req.url, origen);
  if (url.origin !== origen || url.pathname !== req.url.split('?')[0]
    || [...url.searchParams.keys()].some(k => /token|password|api[_-]?key/i.test(k))) return terminar(res, 400);
  // Solo QA de loopback: el worklet mide bloques postganancia y emite cero.
  // Los módulos de AudioWorklet no siempre pasan por las rutas de Playwright.
  if(medirRelevo && url.pathname==='/qa-relevo-meter.js'){
    res.writeHead(200,{'Content-Type':'application/javascript'});
    return res.end(`
      class Medidor extends AudioWorkletProcessor {
        process(inputs){
          const canal=inputs[0]?.[0];
          const n=canal?.length||128;
          const rms=canal?Math.sqrt(canal.reduce((s,x)=>s+x*x,0)/n):0;
          this.port.postMessage({rms,tiempo:currentTime,ms:n/sampleRate*1000});
          return true;
        }
      }
      registerProcessor('qa-relevo-meter',Medidor);
    `);
  }
  const audio = /^\/_maqueta\/((?:0[1-9]|1[01])\.mp3)$/.exec(req.url);
  if (audio) return servirAudio(req, res, audio[1]).catch(() => terminar(res, 404));
  if (url.pathname.startsWith('/_maqueta')) return terminar(res, 404);
  if (ensayo && /^\/api\/apps\/[^/]+\/entities\/User\/me$/.test(url.pathname)) {
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify(cuentasStartupFixture.emisor));
  }
  if (url.pathname.startsWith('/api/') || /^\/(?:login|register)\b/.test(url.pathname)) return terminar(res, 403);
  consultarWorker(req, res);
});

async function cerrar() {
  server.close();
  server.closeAllConnections();
  await fixture.close();
}
process.once('SIGINT', cerrar);
process.once('SIGTERM', cerrar);
server.once('error', async error => { await cerrar(); throw error; });
server.listen(port, host, () => {
  console.log('Bitácora · cuenta ficticia y datos locales. ' + origen + '/orbital-radio');
});
