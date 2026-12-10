import { test } from 'node:test';
import assert from 'node:assert/strict';
import { servirOrigenEditorial } from '../src/lib/orbital-editorial.js';
import { firmarManifiesto, verificarManifiesto } from '../src/lib/orbital-manifiesto.js';
import { crearWav, verificarWav } from '../src/lib/orbital-wav.js';

const hora = 1_800_000_010_500;
const secuencia = Math.floor(hora / 2000);
const pcm = new Uint8Array(64000 * 2);
const a = { id: 'audio-principal', sha256: 'a'.repeat(64), title: 'Principal' };
const b = { id: 'audio-reserva', sha256: 'b'.repeat(64), title: 'Reserva' };
const m = {
  stationId: 'orbital', revision: 'ensayo-01', policyRevision: 'derechos-p2-01',
  slots: [{ id:'intervalo-01', startsAt:new Date(hora-4500).toISOString(), endsAt:new Date(hora+7500).toISOString(),
    primary:a, standby:b }],
};

test('RAD-03 · manifiesto inmutable, límites UTC y rechazo de solapes', async () => {
  const firmado = await firmarManifiesto(m);
  assert.equal((await verificarManifiesto(firmado)).revision, m.revision);
  const manipulado = { ...firmado, manifest: { ...m, revision:'otra' } };
  await assert.rejects(verificarManifiesto(manipulado), /huella/);
  await assert.rejects(firmarManifiesto({ ...m, slots:[m.slots[0],{ ...m.slots[0], id:'solape'}] }), /intervalo/);
});

test('RAD-04/07 · dos oyentes comparten bytes y la reserva abre otra sesión', async () => {
  const manifest = await firmarManifiesto(m);
  const cargar = async ref => ref.id === a.id ? pcm : Uint8Array.from(pcm, () => 88);
  const req = (segmento = null, opciones) => servirOrigenEditorial(manifest, cargar, { now:hora, heartbeat:hora, segmento, ...opciones });
  const estado = await (await req()).json();
  assert.equal(estado.source, 'editorial');
  assert.equal(estado.manifestHash, manifest.hash);
  const respuestas = await Promise.all([req(String(secuencia), {session:estado.sessionId}), req(String(secuencia), {session:estado.sessionId})]);
  assert.deepEqual(await respuestas[0].arrayBuffer(), await respuestas[1].arrayBuffer());
  const reserva = await (await req(null, {drill:'primary'})).json();
  assert.equal(reserva.source, 'contingencia');
  assert.notEqual(reserva.sessionId, estado.sessionId);
  assert.equal((await req(String(secuencia), {session:estado.sessionId,drill:'primary'})).status, 409);
  const reposicion = await req(String(secuencia), {session:reserva.sessionId,drill:'primary'});
  assert.equal(reposicion.status, 200);
  assert.notEqual(new Uint8Array(await reposicion.arrayBuffer())[44], 0);
  assert.equal((await req(null, {drill:'all'})).status, 503);
  assert.equal((await req(null, {now:hora+9000,heartbeat:hora+9000})).status, 503);
  assert.equal((await req(null, {heartbeat:hora-5000})).status, 503);
});

test('RAD-07 · original retirado, fallo de descarga y recuperación gobernada', async () => {
  const manifest = await firmarManifiesto(m);
  const revocado = ref => ref.id === a.id ? null : pcm;
  const caido = ref => ref.id === a.id ? Promise.reject(new Error('timeout')) : pcm;
  const leer = async cargar => (await (await servirOrigenEditorial(manifest, cargar, {now:hora,heartbeat:hora})).json()).source;
  assert.equal(await leer(revocado), 'contingencia');
  assert.equal(await leer(caido), 'contingencia');
  assert.equal(await leer(() => pcm), 'editorial');
});

test('RAD-07 · el transportador solo empaqueta PCM alineado al reloj', () => {
  const onda = crearWav(pcm);
  assert.equal(verificarWav(onda).length, pcm.length);
  const roto = onda.slice(0, 67);
  assert.equal(verificarWav(roto), null);
  assert.equal(verificarWav(crearWav(new Uint8Array(64004))), null);
});
