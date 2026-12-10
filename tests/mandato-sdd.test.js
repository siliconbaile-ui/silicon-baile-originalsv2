import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { respuestaEstado, respuestaEpisodio, servirAudioPublico } from '../src/lib/escucha-publica.server.js';
import { posicionGuardada, guardarPosicion } from '../src/lib/posicion-vod.js';
import { entidades, publicado, original } from './fixtures/escucha.js';

const leer = nombre => JSON.parse(readFileSync(new URL('../docs/sdd/' + nombre, import.meta.url)));
const mapa = leer('mapa.json');
const api = leer('openapi-escucha.json');
test('SDD · los 19 contratos y 67 pruebas enlazan con la matriz técnica', () => {
  const requisitos = new Set(mapa.requisitos.map(c => c.id));
  const pruebas = new Set(mapa.pruebas);
  assert.equal(new Set(mapa.requisitos.map(c => c.modulo)).size, 12);
  assert.equal(requisitos.size, 67);
  assert.equal(pruebas.size, 67);
  for (let i = 1; i <= 67; i++) assert.ok(pruebas.has('QA-' + String(i).padStart(2,'0')));
  for (const c of mapa.requisitos) for (const qa of c.qa) assert.ok(pruebas.has(qa), qa);
  assert.equal(mapa.contratos.length, 19);
  for (const op of mapa.contratos) for (const id of op.requisitos) assert.ok(requisitos.has(id), id);
  for (const [ruta, { get }] of Object.entries(api.paths)) {
    const op = mapa.contratos.find(c => c.ruta === ruta && c.metodo === 'get');
    assert.equal(op.operacion, get.operationId);
    assert.deepEqual(op.requisitos, get['x-requirements']);
  }
});

test('SDD · las claves públicas coinciden exactamente con los contratos originales', async () => {
  const esquemas = api.components.schemas;
  const casos = [
    [respuestaEstado('orbital'), esquemas.StationStatus],
    [await respuestaEpisodio(entidades(), publicado.id, 'https://fixture.invalid'), esquemas.PublicEpisode],
    [respuestaEstado('otra'), esquemas.Error],
  ];
  for (const [res, schema] of casos) assert.deepEqual(Object.keys(await res.json()).sort(), [...schema.required].sort());
});

test('QA-11 · un enlace versionado no reproduce una revisión diferente', async () => {
  const origen = 'https://fixture.invalid';
  const ep = await (await respuestaEpisodio(entidades(), publicado.id, origen)).json();
  const e = entidades([{...publicado,version:2}], [{...original,en_catalogo:true}]);
  const res = await servirAudioPublico({entities:e}, original.id, new Request(ep.enclosureUrl));
  assert.equal(res.status, 404);
});

test('QA-04 · la posición se guarda por versión y se limpia al terminar', () => {
  const vals = new Map();
  const storage = { setItem:(k,v)=>vals.set(k,v), getItem:k=>vals.get(k), removeItem:k=>vals.delete(k) };
  const pista = {id:'archivo01', kind:'archivo', version:original.sha256};
  guardarPosicion(storage, pista, 13.5);
  assert.equal(posicionGuardada(storage,pista),13);
  assert.equal(posicionGuardada(storage,{...pista,version:'otra'}),0);
  assert.equal(posicionGuardada(storage,{...pista,revision:true}),0);
  guardarPosicion(storage,pista,0);
  assert.equal(vals.size,0);
});
