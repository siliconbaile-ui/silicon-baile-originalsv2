import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leerReferenciasInvestigacionAura } from '../src/lib/neo4j-aura.server.js';
import { titularMemoriaAura } from '../src/lib/silicon-entorno.server.js';

test('las investigaciones leen hechos públicos vigentes en modo Read con Cypher fijo', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, datos: JSON.parse(init.body) });
    return Response.json({
      queryType: 'r',
      data: { fields: ['texto', 'fuente'], values: [['ALMA opera en Chile.', 'https://www.almaobservatory.org/']] },
    }, { status: 202 });
  });
  const credentials = { uri: 'neo4j+s://fixture.databases.neo4j.io', database: 'neo4j', username: 'reader', password: 'fixture' };
  const resultado = await leerReferenciasInvestigacionAura(credentials, 'Investiga ALMA y Chile');
  assert.equal(calls[0].datos.accessMode, 'Read');
  assert.match(calls[0].datos.statement, /KnowledgeFact.*aprobado.*publica.*vigente: true/);
  assert.doesNotMatch(calls[0].datos.statement, /MemoriaPersonal|UsuarioSilicon|Investiga/);
  assert.deepEqual(calls[0].datos.parameters.terminos, ['investiga', 'alma', 'chile']);
  assert.deepEqual(resultado, [{ texto: 'ALMA opera en Chile.', fuente: 'https://www.almaobservatory.org/' }]);
});

test('la voz y los recuerdos de una rama de prueba usan un identificador separado del de la misma cuenta real', () => {
  const id = 'titular-fixture';
  const llamadaQA = new Request('http://127.0.0.1/api', { headers: { 'x-data-env': 'dev', 'base44-app-id': 'fixture-sdd-local' } });
  const llamadaNormal = new Request('http://127.0.0.1/api', { headers: { 'base44-app-id': 'fixture-sdd-local' } });
  assert.equal(titularMemoriaAura(id, llamadaQA), 'dev:' + id);
  assert.equal(titularMemoriaAura(id, llamadaNormal), id);
});
