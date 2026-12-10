import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { publicado, borrador, original, privado } from './escucha.js';

// MPEG-1 Layer III, 128 kbps, 44.1 kHz mono. Empty granules carry silence.
// This is a synthetic VOD fixture and is never a station probe.
const frame = Buffer.alloc(417);
frame.set([0xff, 0xfb, 0x90, 0xc0]);
const frames = 1200;
const audio = Buffer.concat(Array(frames).fill(frame));
const master = { ...original, duracion_seg: frames * 1152 / 44100, tamano_bytes: audio.length,
  sha256: createHash('sha256').update(audio).digest('hex') };

export async function abrirFixture() {
  const tablas = { CapituloPodcast: [publicado, borrador], ArchivoAudio: [master, privado], ProgramaRadio: [], LocutorConfig: [] };
  const inesperadas = [];
  let origin;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, origin);
    const json = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
    const match = /^\/api\/apps\/[^/]+\/entities\/([^/]+)(?:\/([^/]+))?$/.exec(url.pathname);
    if (req.method === 'GET' && match && tablas[match[1]]) {
      const filas = tablas[match[1]];
      if (match[2]) {
        const row = filas.find(f => f.id === match[2]);
        return json(row ? 200 : 404, row || {});
      }
      const filtro = JSON.parse(url.searchParams.get('q') || '{}');
      return json(200, filas.filter(f => Object.entries(filtro).every(([k,v]) => v?.$in ? v.$in.includes(f[k]) : f[k] === v)));
    }
    if (req.method === 'POST' && url.pathname.endsWith('/Core/CreateFileSignedUrl')) {
      const body = [];
      for await (const part of req) body.push(part);
      if (JSON.parse(Buffer.concat(body)).file_uri !== master.file_uri) return json(403, {});
      return json(200, { signed_url: origin + '/media/original.mp3' });
    }
    if (req.method === 'GET' && url.pathname === '/media/original.mp3') {
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
      const start = range ? Number(range[1]) : 0;
      const end = range?.[2] ? Math.min(audio.length - 1, Number(range[2])) : audio.length - 1;
      const headers = { 'content-type': 'audio/mpeg', 'accept-ranges': 'bytes', 'content-length': end - start + 1 };
      if (range) headers['content-range'] = 'bytes ' + start + '-' + end + '/' + audio.length;
      res.writeHead(range ? 206 : 200, headers); return res.end(audio.subarray(start, end + 1));
    }
    inesperadas.push(req.method + ' ' + url.pathname);
    json(404, {});
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
  return { origin, inesperadas, close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }) };
}
