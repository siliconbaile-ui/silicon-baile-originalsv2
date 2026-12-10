import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { respuestaEnsayo } from '../../src/lib/orbital-senal-ensayo.js';
import { crearWav } from '../../src/lib/orbital-wav.js';
import { firmarManifiesto, REFERENCIA_MANIFIESTO } from '../../src/lib/orbital-manifiesto.js';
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
  const tablas = {
    CapituloPodcast: [publicado, { ...publicado, id: 'episodio03', titulo: 'Segundo episodio de prueba' },
      { ...publicado, id: 'episodio04', titulo: 'Episodio retirado', archivo_id: 'revocado01' }, borrador],
    ArchivoAudio: [master, privado, { ...master, id: 'revocado01', derechos: 'denegado' }],
    FichaDirectorio: [
      ...Array.from({ length: 14 }, (_, i) => ({
        id: 'ficha-cl-' + i, nombre: 'Costera ' + (i + 1), pais: 'Chile', etapa: 'Seed',
        sector: 'Mar', actividad: 'Análisis de olas', busca: 'Pilotos y alianzas', estado: 'publicada',
        owner_id: 'qa-titular-privado',
      })),
      { id: 'ficha-mx', nombre: 'Salud Norte', pais: 'México', etapa: 'Growth', sector: 'Salud',
        actividad: 'Salud rural', busca: 'Inversión local', estado: 'publicada' },
      { id: 'ficha-privada', nombre: 'Retirada QA', pais: 'Chile', etapa: 'Idea', estado: 'retirada' },
    ],
    ProgramaRadio: [
      { id: 'programatest', nombre: 'Bloque de prueba', estado: 'publicado', dias: ['lun','mar','mie','jue','vie','sab','dom'], hora_inicio: '00:00', hora_fin: '24:00', archivos: [] },
      { id: 'programaprivado', nombre: 'Parrilla privada', estado: 'borrador', dias: ['lun'], hora_inicio: '00:00', hora_fin: '24:00' },
    ], LocutorConfig: [],
  };
  const ahora = Math.floor(Date.now() / 2000) * 2000;
  const tonos = await Promise.all([0,1,2,3,4,5].map(async i => {
    const r = respuestaEnsayo(String(i), i * 2000);
    return Buffer.from(await r.arrayBuffer()).subarray(44);
  }));
  const primWav = crearWav(Buffer.concat(tonos.slice(0,3)));
  const reservaWav = crearWav(Buffer.concat(tonos.slice(3,6)));
  const medio = (id, titulo, bytes) => ({ id, titulo, mime:'audio/wav', derechos:'autorizado', en_catalogo:false,
    tamano_bytes:bytes.length, sha256:createHash('sha256').update(bytes).digest('hex'), file_uri:'private://' + id });
  const prim = medio('editorial01', 'Principal del fixture', primWav);
  const respaldo = medio('reserva01', 'Reserva del fixture', reservaWav);
  const ref = a => ({ id:a.id, title:a.titulo, sha256:a.sha256 });
  const config = await firmarManifiesto({ stationId:'orbital', revision:'fixture-local', policyRevision:'qa', slots:[
    { id:'ventana', startsAt:new Date(ahora-100_000).toISOString(), endsAt:new Date(ahora+1_000_000).toISOString(),
      primary:ref(prim), standby:ref(respaldo) },
  ] });
  const pruebas = { ...tablas, CapituloPodcast: [], ArchivoAudio: [prim, respaldo], EventoEstacion: [
    { tipo:'mantenimiento', estado:'registrada', referencia:REFERENCIA_MANIFIESTO, detalle:JSON.stringify(config) },
  ] };
  const inesperadas = [];
  let origin;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, origin);
    const json = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
    const match = /^\/api\/apps\/[^/]+\/entities\/([^/]+)(?:\/([^/]+))?$/.exec(url.pathname);
    const entorno = req.headers['x-data-env'] === 'dev' ? pruebas : tablas;
    if (req.method === 'GET' && match && entorno[match[1]]) {
      const filas = entorno[match[1]];
      if (match[2]) {
        const row = filas.find(f => f.id === match[2]);
        return json(row ? 200 : 404, row || {});
      }
      const filtro = JSON.parse(url.searchParams.get('q') || '{}');
      const coinciden = filas.filter(f => Object.entries(filtro).every(([key, value]) => {
        if (value?.$in) return value.$in.includes(f[key]);
        if (value?.$lt) return f[key] < value.$lt;
        return f[key] === value;
      }));
      if (url.searchParams.get('sort') === '-id') coinciden.sort((a,b) => b.id.localeCompare(a.id));
      return json(200, coinciden.slice(0, Number(url.searchParams.get('limit') || coinciden.length)));
    }
    if (req.method === 'POST' && url.pathname.endsWith('/Core/CreateFileSignedUrl')) {
      const body = [];
      for await (const part of req) body.push(part);
      const uri = JSON.parse(Buffer.concat(body)).file_uri;
      if (uri === prim.file_uri) return json(200, { signed_url: origin + '/media/prim.wav' });
      if (uri === respaldo.file_uri) return json(200, { signed_url: origin + '/media/reserva.wav' });
      if (uri !== master.file_uri) return json(403, {});
      return json(200, { signed_url: origin + '/media/original.mp3' });
    }
    if (req.method === 'GET' && ['/media/prim.wav','/media/reserva.wav'].includes(url.pathname)) {
      const bytes = url.pathname === '/media/prim.wav' ? primWav : reservaWav;
      res.writeHead(200, { 'content-type':'audio/wav', 'content-length': bytes.length });
      return res.end(bytes);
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
  return { origin, inesperadas, prepararCatalogoDev: () => { pruebas.ArchivoAudio.push({ ...master, id: 'desarrollo01', titulo: 'Tonos de prueba', en_catalogo: true }); }, close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }) };
}
