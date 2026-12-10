import test from 'node:test';
import assert from 'node:assert/strict';
import { respuestaEstado, respuestaEpisodio, servirAudioPublico, archivoParaRevision } from '../src/lib/escucha-publica.server.js';
import { estacion, publicado, borrador, original, privado, entidades } from './fixtures/escucha.js';

const estudio = 'https://fixture.invalid';
const request = (id, headers) => new Request(studioUrl('/api/audio/' + id), { headers });
const studioUrl = ruta => new URL(ruta, estudio);
function servicio(e = entidades()) {
  const firmas = [];
  return { firmas, entities: e, integrations: { Core: { async CreateFileSignedUrl({ file_uri }) {
    firmas.push(file_uri);
    return { signed_url: 'https://almacen.invalid/prueba' };
  } } } };
}

test('RAD-04 · estación sin fuente, HTTP 200 y marcas manuales quedan fuera del aire', async () => {
  for (const diagnostico of [estacion, { estado: 'verificada', publica: true, http: 200, url_stream: 'https://interno.invalid' }]) {
    const res = respuestaEstado('orbital', diagnostico);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { stationId: 'orbital', state: 'off_air', mode: 'none', programId: null, assetVersionId: null, sessionId: null, observedAt: null, programStartAt: null, mediaPositionMs: null, publicStreamUrl: null, reason: 'uncertified' });
  }
  assert.equal(respuestaEstado('otra').status, 404);
});

test('QA-07 · el borrador y su audio no tienen proyección ni firma pública', async () => {
  const sr = servicio();
  assert.equal((await respuestaEpisodio(sr.entities, borrador.id, estudio)).status, 404);
  const res = await servirAudioPublico(sr, privado.id, request(privado.id));
  assert.equal(res.status, 404);
  assert.deepEqual(sr.firmas, []);
});

test('POD-06 · la versión pública incluye duración medida y un enlace del propio sitio', async () => {
  const res = await respuestaEpisodio(entidades(), publicado.id, estudio);
  assert.equal(res.status, 200);
  const e = await res.json();
  assert.deepEqual(Object.keys(e).sort(), ['slug','versionId','title','summary','language','durationMs','publishedAt','enclosureUrl','mime','byteSize'].sort());
  assert.equal(e.durationMs, 2000);
  assert.equal(e.title, publicado.titulo);
  assert.equal(new URL(e.enclosureUrl).origin, estudio);
  assert.ok(e.enclosureUrl.includes(original.id));
  assert.ok(!JSON.stringify(e).includes('private://'));
});

test('QA-05 · el audio de episodio publicado admite Range sin exponer el almacén', async () => {
  const sr = servicio();
  const res = await servirAudioPublico(sr, original.id, request(original.id, {range:'bytes=0-2'}), async (_url, opciones) => {
    assert.equal(new Headers(opciones.headers).get('range'), 'bytes=0-2');
    return new Response(new Uint8Array([1, 2, 3]), {status:206, headers:{'content-type':'audio/mpeg','content-range':'bytes 0-2/16000'}});
  });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), 'bytes 0-2/16000');
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual([...new Uint8Array(await res.arrayBuffer())], [1, 2, 3]);
  assert.deepEqual(sr.firmas, [original.file_uri]);
});

test('QA-07 · retirar publicación o derechos impide volver a servir la versión', async () => {
  for (const e of [entidades([borrador]), entidades([publicado], [{...original, derechos:'denegado',en_catalogo:true}])]) {
    const sr = servicio(e);
    assert.equal((await servirAudioPublico(sr, original.id, request(original.id))).status, 404);
    assert.equal((await respuestaEpisodio(e, publicado.id, estudio)).status, 404);
    assert.equal(sr.firmas.length, 0);
  }
});

test('QA-08 · la revisión privada requiere titular o administrador y derechos vigentes', async () => {
  const e = entidades();
  assert.equal(await archivoParaRevision(e, {id:'otro',role:'user'}, privado.id), null);
  assert.equal((await archivoParaRevision(e, {id:'titular02',role:'user'}, privado.id)).id, privado.id);
  assert.equal((await archivoParaRevision(e, {id:'admin01',role:'admin'}, privado.id)).id, privado.id);
  assert.equal(await archivoParaRevision(entidades([borrador],[{...privado,derechos:'denegado'}]), {id:'admin01',role:'admin'}, privado.id), null);
});
