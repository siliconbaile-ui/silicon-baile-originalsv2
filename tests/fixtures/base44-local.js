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
const master = { ...original, en_catalogo: true, duracion_seg: frames * 1152 / 44100, tamano_bytes: audio.length,
  sha256: createHash('sha256').update(audio).digest('hex') };

export const cuentasStartupFixture = {
  emisor: { id: 'qa-emisor', email: 'emisor@example.invalid', full_name: 'Emisor QA', role: 'user' },
  receptor: { id: 'qa-receptor', email: 'receptor@example.invalid', full_name: 'Receptor QA', role: 'user' },
};

export const aporteRetirableFixture = 'Aporte privado de la cuenta emisora del fixture';

const coincide = (fila, filtro) => Object.entries(filtro).every(([key, value]) => {
  if (key === '$or') return value.some(f => coincide(fila, f));
  if (value?.$in) return value.$in.includes(fila[key]);
  if (value?.$ne !== undefined) return fila[key] !== value.$ne;
  if (value?.$lt) return fila[key] < value.$lt;
  return fila[key] === value;
});

async function leerJson(req) {
  const partes = [];
  for await (const parte of req) partes.push(parte);
  return JSON.parse(Buffer.concat(partes).toString());
}

export async function abrirFixture({ salon = false } = {}) {
  const tablas = {
    CapituloPodcast: [publicado, { ...publicado, id: 'episodio03', titulo: 'Segundo episodio de prueba' },
      { ...publicado, id: 'episodio04', titulo: 'Episodio retirado', archivo_id: 'revocado01' }, borrador],
    ArchivoAudio: [master, { ...master, id: 'catalogoextra', titulo: 'Otro original de prueba' }, privado, { ...master, id: 'revocado01', derechos: 'denegado' }],
    FichaDirectorio: [
      ...Array.from({ length: 14 }, (_, i) => ({
        id: 'ficha-cl-' + i, nombre: 'Costera ' + (i + 1), pais: 'Chile', etapa: 'Seed',
        sector: 'Mar', actividad: 'Análisis de olas', busca: 'Pilotos y alianzas', estado: 'publicada',
        owner_id: i === 0 ? cuentasStartupFixture.emisor.id : 'qa-titular-privado',
      })),
      { id: 'ficha-mx', nombre: 'Salud Norte', pais: 'México', etapa: 'Growth', sector: 'Salud',
        actividad: 'Salud rural', busca: 'Inversión local', estado: 'publicada', owner_id: cuentasStartupFixture.receptor.id },
      { id: 'ficha-privada', nombre: 'Retirada QA', pais: 'Chile', etapa: 'Idea', estado: 'retirada' },
    ],
    StartupPassport: Object.values(cuentasStartupFixture).map(u => ({
      id: 'passport-' + u.id, created_by_id: u.id, visibilidad: 'revision_directorio', nombre: u.full_name,
    })),
    ConexionStartup: [],
    MensajeAgentConnect: [{
      id: 'aporte-qa-emisor', mensaje_id: '34cac041-9763-43bd-a3b2-16300406c96d',
      sala_id: 'startup-network-2027', user_id: cuentasStartupFixture.emisor.id,
      estado_publicacion: 'publicado', texto: aporteRetirableFixture, momento: '2026-12-10T12:00:00Z',
    }],
    ProgramaRadio: [
      { id: 'programatest', nombre: 'Bloque de prueba', estado: 'publicado', dias: ['lun','mar','mie','jue','vie','sab','dom'], hora_inicio: '00:00', hora_fin: '24:00', archivos: [] },
      { id: 'programaprivado', nombre: 'Parrilla privada', estado: 'borrador', dias: ['lun'], hora_inicio: '00:00', hora_fin: '24:00' },
    ], LocutorConfig: [], ConsentimientoMemoriaLya: [],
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
  if (salon) {
    pruebas.StartupPassport = [{ id: 'passport-qa-salon', created_by_id: cuentasStartupFixture.emisor.id, nombre: 'B2Bytes' }];
  }
  const lecturas = [];
  let audioEnsayoPodcast;
  let origin;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, origin);
    const json = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(data)); };
    const match = /^\/api\/apps\/[^/]+\/entities\/([^/]+)(?:\/([^/]+))?$/.exec(url.pathname);
    const entorno = req.headers['x-data-env'] === 'dev' ? pruebas : tablas;
    if (req.method === 'GET' && match?.[1] === 'User' && match[2] === 'me') {
      const identidad = /^Bearer qa-local-(emisor|receptor)$/.exec(req.headers.authorization || '');
      if (!identidad) return json(401, {});
      const cuenta = cuentasStartupFixture[identidad[1]];
      return json(200, salon && identidad[1] === 'emisor' ? { ...cuenta, role: 'admin' } : cuenta);
    }
    if (salon && entorno === pruebas && match?.[1] === 'CapituloPodcast') {
      if (req.method === 'POST' && !match[2]) {
        const fila = { ...await leerJson(req), id: 'piloto-' + pruebas.CapituloPodcast.length, updated_date: new Date().toISOString() };
        pruebas.CapituloPodcast.push(fila);
        return json(200, fila);
      }
      if (req.method === 'PATCH' && match[2] === 'update-many') {
        const { query, data } = await leerJson(req);
        const filas = pruebas.CapituloPodcast.filter(fila => coincide(fila, query));
        for (const fila of filas) Object.assign(fila, data.$set, { updated_date: new Date().toISOString() });
        return json(200, { success: true, updated: filas.length, has_more: false });
      }
    }
    if (match?.[1] === 'ConexionStartup' && req.method === 'POST' && !match[2]) {
      const datos = await leerJson(req);
      const fila = { ...datos, id: 'solicitud-' + (entorno.ConexionStartup.length + 1), created_date: new Date().toISOString() };
      entorno.ConexionStartup.push(fila);
      return json(200, fila);
    }
    if (['ConexionStartup', 'MensajeAgentConnect'].includes(match?.[1]) && req.method === 'PATCH' && match[2] === 'update-many') {
      const { query, data } = await leerJson(req);
      const filas = entorno[match[1]].filter(row => coincide(row, query));
      for (const fila of filas) Object.assign(fila, data.$set);
      return json(200, { success: true, updated: filas.length, has_more: false });
    }
    if (req.method === 'GET' && match && entorno[match[1]]) {
      const filas = entorno[match[1]];
      const filtro = JSON.parse(url.searchParams.get('q') || '{}');
      lecturas.push(match[1]);
      if (match[2] === 'count') return json(200, { count: filas.filter(f => coincide(f, filtro)).length });
      if (match[2]) {
        const row = filas.find(f => f.id === match[2]);
        return json(row ? 200 : 404, row || {});
      }
      const coinciden = filas.filter(f => coincide(f, filtro));
      if (url.searchParams.get('sort') === '-id') coinciden.sort((a,b) => b.id.localeCompare(a.id));
      return json(200, coinciden.slice(0, Number(url.searchParams.get('limit') || coinciden.length)));
    }
    if (req.method === 'GET' && url.pathname === '/media/podcast-ensayo.mp3' && audioEnsayoPodcast) {
      return servirMp3(audioEnsayoPodcast);
    }
    if (req.method === 'POST' && url.pathname.endsWith('/Core/CreateFileSignedUrl')) {
      const body = [];
      for await (const part of req) body.push(part);
      const uri = JSON.parse(Buffer.concat(body)).file_uri;
      if (uri === prim.file_uri) return json(200, { signed_url: origin + '/media/prim.wav' });
      if (uri === respaldo.file_uri) return json(200, { signed_url: origin + '/media/reserva.wav' });
      if (uri === 'private://podcast-ensayo') return json(200, { signed_url: origin + '/media/podcast-ensayo.mp3' });
      if (uri !== master.file_uri) return json(403, {});
      return json(200, { signed_url: origin + '/media/original.mp3' });
    }
    if (req.method === 'GET' && ['/media/prim.wav','/media/reserva.wav'].includes(url.pathname)) {
      const bytes = url.pathname === '/media/prim.wav' ? primWav : reservaWav;
      res.writeHead(200, { 'content-type':'audio/wav', 'content-length': bytes.length });
      return res.end(bytes);
    }
    if (req.method === 'GET' && url.pathname === '/media/original.mp3') return servirMp3(audio);
    function servirMp3(audio) {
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
  function incorporarEnsayoPodcast(bytes, qa) {
    audioEnsayoPodcast = bytes;
    tablas.ArchivoAudio.push({
      ...master, id: 'archivoensayo', file_uri: 'private://podcast-ensayo', titulo: 'Máster de ensayo P4',
      duracion_seg: qa.duracionMs / 1000, sha256: qa.sha256, tamano_bytes: qa.bytes, en_catalogo: false,
    });
    tablas.CapituloPodcast.push({ ...publicado, id: 'episodioensayo', titulo: 'Máster de ensayo P4', archivo_id: 'archivoensayo' });
  }
  return { origin, inesperadas, lecturas, incorporarEnsayoPodcast, prepararCatalogoDev: () => { pruebas.ArchivoAudio.push({ ...master, id: 'desarrollo01', titulo: 'Tonos de prueba', en_catalogo: true }); }, close: () => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }) };
}
