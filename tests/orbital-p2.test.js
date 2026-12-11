import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construirParrilla } from '../src/lib/orbital-parrilla.js';
import { respuestaEnsayo, estadoEnsayo, SEGMENTO_MS } from '../src/lib/orbital-senal-ensayo.js';
import { observarAudio } from '../src/lib/orbital-sonda.js';
import { esRamaConDatosDePrueba } from '../src/lib/silicon-entorno.server.js';
import { crearOrigenOrbital } from '../scripts/orbital-origen.js';

const diaCompleto = { id: 'semanal', nombre: 'Orbital', dias: ['lun','mar','mie','jue','vie','sab','dom'], hora_inicio: '00:00', hora_fin: '24:00' };
const elDia = (date, dias = 1) => construirParrilla([diaCompleto], new Date(date), dias).find(s => Date.parse(s.startsAt) <= Date.parse(date) && Date.parse(date) < Date.parse(s.endsAt));
test('RAD-03 · el día local dura 25 h o 23 h en los cambios de Santiago', () => {
  const otono = elDia('2026-04-04T18:00:00Z');
  const primavera = elDia('2026-09-06T18:00:00Z');
  assert.equal((Date.parse(otono.endsAt) - Date.parse(otono.startsAt)) / 3600000, 25);
  assert.equal((Date.parse(primavera.endsAt) - Date.parse(primavera.startsAt)) / 3600000, 23);
});

test('RAD-03 · medianoche, borde exclusivo, huecos y solape seguro', () => {
  const now = new Date('2026-12-10T04:00:00Z');
  const p = { id: 'trasnoche', nombre: 'Trasnoche', dias: ['mie'], hora_inicio: '23:00', hora_fin: '02:00' };
  const q = { id: 'sigue', nombre: 'Madrugada', dias: ['jue'], hora_inicio: '02:00', hora_fin: '03:00' };
  const conflicto = { ...q, id: 'conflicto', hora_inicio: '01:30' };
  const parrilla = construirParrilla([q, conflicto, p], now, 1);
  assert.equal(parrilla.length, 2);
  assert.equal(parrilla[0].startsAt, '2026-12-10T02:00:00.000Z');
  assert.equal(parrilla[0].endsAt, parrilla[1].startsAt);
  assert.equal(parrilla[1].programId, 'sigue');
  assert.equal(parrilla[1].endsAt, '2026-12-10T06:00:00.000Z');
});

test('RAD-01/07 · dos conexiones reciben los mismos bytes y el cursor viejo caduca', async () => {
  const t = 1_800_000_010_500;
  const m = estadoEnsayo(t);
  const [a, b] = await Promise.all([respuestaEnsayo(String(m.sequence), t), respuestaEnsayo(String(m.sequence), t + 900)]);
  assert.ok(m.positionMs > 0);
  assert.equal(a.headers.get('x-orbital-sequence'), String(m.sequence));
  assert.deepEqual(new Uint8Array(await a.arrayBuffer()), new Uint8Array(await b.arrayBuffer()));
  assert.equal((await respuestaEnsayo(String(m.sequence), t + 30_000)).status, 410);
  assert.equal((await respuestaEnsayo(String(m.sequence + 20), t)).status, 404);
});

test('RAD-04 · la sonda exige PCM decodificable, no silencio, reloj vigente y avance', async () => {
  const t = 1_800_000_010_500;
  const m = estadoEnsayo(t);
  const siguiente = estadoEnsayo(t + SEGMENTO_MS);
  const fuente = (seq, instante) => respuestaEnsayo(String(seq), instante);
  const a = await fuente(m.sequence, t);
  const b = await fuente(siguiente.sequence, t + SEGMENTO_MS);
  assert.equal((await observarAudio(m, a, siguiente, b, t + SEGMENTO_MS)).healthy, true);
  assert.equal((await observarAudio(m, await fuente(m.sequence, t), m, await fuente(m.sequence, t), t)).healthy, false);
  assert.equal((await observarAudio(m, new Response('<h1>200</h1>'), siguiente, await fuente(siguiente.sequence, t + SEGMENTO_MS), t + SEGMENTO_MS)).healthy, false);
  assert.equal((await observarAudio(m, await fuente(m.sequence, t), siguiente, await fuente(siguiente.sequence, t + SEGMENTO_MS), t + 60_000)).healthy, false);
  const original = await fuente(m.sequence, t);
  const bytes = new Uint8Array(await original.arrayBuffer());
  bytes.fill(0, 44);
  assert.equal((await observarAudio(m, new Response(bytes, { headers: original.headers }), siguiente, await fuente(siguiente.sequence, t + SEGMENTO_MS), t + SEGMENTO_MS)).healthy, false);
});

test('RAD-04 · el ensayo requiere el sandbox de rama y datos de prueba', () => {
  const id = '6b15f1edda67264c4d534193';
  const headers = { 'base44-app-id': id, 'x-data-env': 'dev' };
  const branch = 'https://preview-sandbox--' + id + '--b-aabb00.base44.app';
  assert.ok(esRamaConDatosDePrueba(new Request(branch, { headers })));
  assert.ok(!esRamaConDatosDePrueba(new Request('https://siliconbaileoriginals.base44.app', { headers })));
  assert.ok(!esRamaConDatosDePrueba(new Request(branch, { headers: { ...headers, 'x-data-env': 'prod' } })));
  assert.ok(!esRamaConDatosDePrueba(new Request('https://preview-sandbox--' + id + '.base44.app', { headers })));
  const version = 'branch:' + 'a'.repeat(24);
  assert.ok(esRamaConDatosDePrueba(new Request('https://worker.internal', { headers }), version));
  assert.ok(!esRamaConDatosDePrueba(new Request('https://worker.internal', { headers: { ...headers, 'x-data-env': 'prod' } }), version));
});

test('RAD-02 · el origen avanza sin oyentes y rechaza heartbeat vencido', async t => {
  let now = 1_800_000_010_500;
  const origen = await crearOrigenOrbital({ reloj: () => now, intervalo: 10 });
  t.after(origen.cerrar);
  const inicial = origen.estado().sequence;
  now += 10_000;
  await new Promise(resolve => setTimeout(resolve, 40));
  const r = await fetch(origen.url);
  assert.ok((await r.json()).sequence > inicial);
  origen.pausar();
  now += 20_000;
  assert.equal((await fetch(origen.url)).status, 503);
});
