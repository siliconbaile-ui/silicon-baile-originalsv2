import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import {
  createParallelTask, getParallelTask, getParallelTaskResult, verificarWebhookParallel,
} from '../src/lib/lya-parallel-task.server.js';

const clave = 'fixture-parallel-key';
const runId = 'trun_9907962f83aa4d9d98fd7f4bf745d654';
const solicitudId = 'sol_fixture_001';
const webhookUrl = 'https://preview-siliconbaile.base44.app/api/webhooks/parallel';
const urlPublica = 'https://www.almaobservatory.org/en/about-alma/';
const terminal = { run_id: runId, status: 'completed', is_active: false };

test('investigación de Lya solicita salida JSON, limita las referencias a fuentes públicas y registra su webhook', async () => {
  const creado = await createParallelTask({
    clave,
    consulta: 'Documentación pública del observatorio ALMA 2024-2026',
    webhookUrl,
    solicitudId,
    referencias: [
      { texto: 'El observatorio ALMA está en Chile.', fuente: urlPublica, titular: 'no exportar' },
      { texto: 'Fuente interna.', fuente: 'https://servicio.internal/panel' },
      { texto: 'Referencia sin enlace', fuente: 'texto libre' },
    ],
    fetcher: async (url, init) => {
      assert.equal(url, 'https://api.parallel.ai/v1/tasks/runs');
      assert.equal(init.method, 'POST');
      assert.equal(init.redirect, 'manual');
      assert.equal(init.headers['x-api-key'], clave);
      const datos = JSON.parse(init.body);
      assert.equal(datos.processor, 'lite');
      assert.equal(datos.input.tema, 'Documentación pública del observatorio ALMA 2024-2026');
      assert.deepEqual(datos.input.referencias_publicas, [{ texto: 'El observatorio ALMA está en Chile.', fuente: urlPublica }]);
      assert.equal(datos.task_spec.output_schema.type, 'json');
      assert.deepEqual(datos.task_spec.output_schema.json_schema.required, ['resumen', 'hallazgos']);
      assert.deepEqual(datos.webhook, { url: webhookUrl, event_types: ['task_run.status'] });
      assert.deepEqual(datos.metadata, { solicitud_id: solicitudId });
      assert.equal(datos.memory_scope_key, undefined);
      assert.equal(datos.previous_interaction_id, undefined);
      return Response.json({ run_id: runId, status: 'queued', is_active: true }, { status: 202 });
    },
  });
  assert.deepEqual(creado, { runId, estado: 'queued', activo: true });
});

test('rechaza consultas con identificadores o correo, URL de callback insegura e IDs de ruta manipulados antes de llamar', async () => {
  const fetcher = async () => { assert.fail('El proveedor no debe recibir esta solicitud.'); };
  for (const consulta of [
    'Contacto persona@example.org', 'Investiga https://sitio.example.org', 'Consulta el RUT 12.345.678-9',
    'Investiga el teléfono +56 9 1234 5678', 'A'.repeat(501),
  ]) {
    await assert.rejects(createParallelTask({ clave, consulta, fetcher }), { status: 400 });
  }
  await assert.rejects(createParallelTask({
    clave, consulta: 'Informe público del radar', webhookUrl: 'https://127.0.0.1/api', fetcher,
  }), { status: 503 });
  await assert.rejects(getParallelTask({ clave, runId: 'trun_aaaaaaaa/../../', fetcher }), { status: 400 });
  await assert.rejects(getParallelTask({ clave, runId: [runId], fetcher }), { status: 400 });
  await assert.rejects(getParallelTaskResult({ clave, runId: 'trun_aaaaaaaa?timeout=9000', fetcher }), { status: 400 });
});

test('la consulta de estado conserva el ID esperado y distingue fallos de transporte o proveedor', async () => {
  const consulta = fetcher => getParallelTask({ clave, runId, fetcher });
  assert.deepEqual(await consulta(async (url, init) => {
    assert.equal(url, 'https://api.parallel.ai/v1/tasks/runs/' + runId);
    assert.equal(init.method, 'GET');
    assert.equal(init.body, undefined);
    return Response.json({ run_id: runId, status: 'cancelling' });
  }), { runId, estado: 'cancelling', activo: true });
  await assert.rejects(consulta(async () => new Response(null, { status: 429 })), { status: 429 });
  await assert.rejects(consulta(async () => { throw new Error('No reenviar el detalle de red'); }), { status: 504 });
  await assert.rejects(consulta(async () => new Response(null, { status: 302 })), { status: 302 });
  await assert.rejects(consulta(async () => Response.json({ ...terminal, run_id: 'trun_0000000000' })), { status: 502 });
  await assert.rejects(consulta(async () => Response.json({ ...terminal, status: 'inesperado' })), { status: 502 });
});

test('el informe sólo conserva citas verificables del proveedor, con su campo de evidencia y extracto', async () => {
  const resultado = await getParallelTaskResult({ clave, runId, fetcher: async (url, init) => {
    assert.equal(url, 'https://api.parallel.ai/v1/tasks/runs/' + runId + '/result?timeout=2');
    assert.equal(init.method, 'GET');
    const cita = { url: urlPublica, title: 'Observatorio ALMA', excerpts: ['ALMA se encuentra en el norte de Chile.'] };
    return Response.json({
      run: terminal,
      output: {
        type: 'json',
        content: { resumen: 'Referencia del observatorio ALMA.', hallazgos: ['ALMA está en Chile.'], enlaces: ['https://inventado.com/'] },
        basis: [
          { field: 'resumen', citations: [cita, { url: 'javascript:alert(1)' }] },
          { field: 'hallazgos.0', citations: [{ ...cita, url: urlPublica + '#seccion' }] },
          { field: 'hallazgos.9', citations: [{ url: 'https://omitida.com/' }] },
          { field: 'enlaces', citations: [{ url: 'https://inventado.com/' }] },
        ],
      },
    });
  } });
  assert.deepEqual(resultado, {
    runId, estado: 'completed', activo: false,
    resultado: {
      resumen: 'Referencia del observatorio ALMA.', hallazgos: ['ALMA está en Chile.'],
      fuentes: [{
        url: urlPublica, titulo: 'Observatorio ALMA', extracto: 'ALMA se encuentra en el norte de Chile.',
        campos: ['resumen', 'hallazgos.0'],
      }],
    },
  });
  await assert.rejects(getParallelTaskResult({ clave, runId, fetcher: async () => Response.json({
    run: terminal, output: { type: 'text', content: 'Respuesta en otro formato' },
  }) }), { status: 502 });
});

const bytesSecreto = Buffer.from('fixture-key-for-parallel-webhooks');
const secreto = 'whsec_' + bytesSecreto.toString('base64');
const ahora = Date.parse('2026-12-11T10:30:00Z');
const timestamp = Math.floor(ahora / 1000);
const eventoId = 'whevent_fixture_123';
const payload = JSON.stringify({
  type: 'task_run.status',
  data: { ...terminal, metadata: { solicitud_id: solicitudId, etiqueta: 'investigación' } },
}, null, 2);

function webhook({
  body = payload, original = body, sello = timestamp, id = eventoId,
  version = 'v1', soloFirma = false, extraHeaders = {}, legacy = false,
} = {}) {
  const firma = createHmac('sha256', legacy ? secreto : bytesSecreto).update([eventoId, sello, original].join('.')).digest('base64');
  return new Request(webhookUrl, {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/json',
      'webhook-id': id,
      'webhook-timestamp': String(sello),
      'webhook-signature': (soloFirma ? '' : 'v0,otraFirma v1,' + Buffer.alloc(32).toString('base64') + ' ') + version + ',' + firma,
      ...extraHeaders,
    },
  });
}

test('el webhook verifica el JSON original con UTF-8 y acepta una firma válida de una lista rotada', async () => {
  assert.deepEqual(await verificarWebhookParallel(webhook(), secreto, ahora), {
    eventoId, runId, estado: 'completed', solicitudId,
  });
  const failed = JSON.stringify({ type: 'task_run.status', data: { run_id: runId, status: 'failed' } });
  assert.deepEqual(await verificarWebhookParallel(webhook({ body: failed }), secreto, ahora), {
    eventoId, runId, estado: 'failed', solicitudId: null,
  });
});

test('un espacio heredado de Parallel verifica su firma con la credencial completa', async () => {
  assert.deepEqual(await verificarWebhookParallel(webhook({ legacy: true }), secreto, ahora), {
    eventoId, runId, estado: 'completed', solicitudId,
  });
});

test('el webhook rechaza alteración, reenvío fuera de la ventana, estado desconocido y secreto inválido', async () => {
  const inputs = [
    webhook({ body: JSON.stringify(JSON.parse(payload)), original: payload }),
    webhook({ id: 'whevent_otro' }),
    webhook({ sello: timestamp - 301 }),
    webhook({ sello: timestamp + 301 }),
    webhook({ version: 'v2', soloFirma: true }),
    webhook({ body: '{"type":"findall.status","data":{}}' }),
    webhook({ body: JSON.stringify({ type: 'task_run.status', data: { ...terminal, status: 'running' } }) }),
    webhook({ body: 'X'.repeat(64 * 1024 + 1) }),
  ];
  for (const input of inputs) assert.equal(await verificarWebhookParallel(input, secreto, ahora), null);
  assert.equal(await verificarWebhookParallel(webhook(), 'whsec_fixture_invalido', ahora), null);
});
