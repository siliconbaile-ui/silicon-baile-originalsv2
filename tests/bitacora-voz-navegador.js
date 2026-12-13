import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { fromJSON } from 'seroval';
import { abrirFixture, cuentasStartupFixture } from './fixtures/base44-local.js';
import { resolverRpc } from './fixtures/rpc-local.js';
import { VERSION_CONSENTIMIENTO_LLAMADA } from '../src/lib/agente-consentimiento.js';
import { fichaPiloto } from '../src/lib/bitacora.js';

const worker = 'http://127.0.0.1:8796';
const llamada = 'wss://lya-fixture.invalid/bitacora';
const conversacion = 'conv_qa_bitacora_local';
const saludo = 'Hola, soy Lya. Este saludo pertenece a una llamada de prueba.';
const frase = 'Al llegar a Saturno, dejemos respirar la música.';
const otra = 'Mantener esta frase únicamente en la llamada.';

// El micrófono se sustituye por una pista silenciosa. Solo se simulan los dos
// extremos externos: el protocolo de ElevenLabs y la persistencia remota.
test('Bitácora · de llamada simulada a nota privada, con dos consentimientos independientes', { timeout: 90_000 }, async t => {
  const fixture = await abrirFixture();
  t.after(fixture.close);
  const browser = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => browser.close());
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const rpc = await resolverRpc('iniciarAgente', 'cerrarAgente', 'guardarBitacora');
  const headers = { 'Base44-App-Id': 'fixture-sdd-local', 'Base44-Service-Authorization': 'Bearer fixture-local',
    'Base44-Api-Url': fixture.origin, 'X-Data-Env': 'dev' };
  const usuario = { ...cuentasStartupFixture.emisor, role: 'admin' };
  const inicios = [], cierres = [], guardados = [], inesperadas = [], errores = [];
  let canal;
  await ctx.addInitScript(() => {
    localStorage.setItem('base44_access_token', 'qa-local-emisor');
    window.qaMicros = [];
    navigator.mediaDevices.getUserMedia = async () => {
      const pista = new AudioContext().createMediaStreamDestination().stream;
      window.qaMicros.push(pista.getAudioTracks()[0]);
      return pista;
    };
  });
  await ctx.routeWebSocket(/.*/, ws => {
    if (ws.url() !== llamada) {
      inesperadas.push('WebSocket ajeno al ensayo');
      return ws.close();
    }
    ws.onMessage(raw => {
      if (JSON.parse(raw).type !== 'conversation_initiation_client_data') return;
      canal = ws;
      ws.send(JSON.stringify({ type: 'conversation_initiation_metadata',
        conversation_initiation_metadata_event: { conversation_id: conversacion } }));
      ws.send(JSON.stringify({ type: 'agent_response', agent_response_event: { agent_response: saludo, event_id: 1 } }));
    });
  });
  await ctx.route('**/*', route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== worker) return route.abort();
    if (url.pathname.endsWith('/entities/User/me')) return route.fulfill({ json: usuario });
    if (req.method() === 'POST') {
      // El SDK envía métricas de navegación al mismo origen. Se descartan aquí.
      if (url.pathname.endsWith('/analytics/track/batch')
        || /^\/api\/app-logs\/[a-f0-9]{24}\/log-user-in-app\/orbital-radio$/.test(url.pathname)) {
        if ([saludo, frase, otra].some(texto => req.postData()?.includes(texto))) inesperadas.push('Conversación en métricas');
        return route.fulfill({ status: 204 });
      }
      const responder = result => route.fulfill({ json: { result } });
      if (url.pathname === rpc.iniciarAgente) {
        inicios.push(fromJSON(req.postDataJSON()).data);
        return responder({ disponible: true, signed_url: llamada, variables: {}, herramientas: true });
      }
      if (url.pathname === rpc.cerrarAgente) {
        cierres.push(fromJSON(req.postDataJSON()).data);
        return responder({ ok: true });
      }
      if (url.pathname === rpc.guardarBitacora) {
        const { data } = fromJSON(req.postDataJSON());
        guardados.push(data);
        return responder({ capitulo: { ...fichaPiloto, id: 'piloto-qa', notas_produccion: data.notas }, reutilizado: false });
      }
      inesperadas.push(url.pathname);
      return route.abort();
    }
    return route.continue({ headers: { ...req.headers(), ...headers } });
  });

  const page = await ctx.newPage();
  page.setDefaultTimeout(15_000);
  page.on('pageerror', error => errores.push(error.message));
  const dialogo = page.getByRole('dialog');
  const boton = name => dialogo.getByRole('button', { name, exact: true });
  const notas = dialogo.getByLabel('Notas del borrador');
  const microfonos = () => page.evaluate(() => window.qaMicros.map(t => t.readyState));

  await page.goto(worker + '/orbital-radio');
  await page.getByRole('link', { name: 'Vista Orbital' }).click();
  await page.getByRole('button', { name: 'Conversar con Lya' }).click();
  await dialogo.getByText('Iniciar llamada de prueba con Lya').click();
  const aceptarVoz = dialogo.getByRole('checkbox', { name: /Acepto la voz privada/ });
  await aceptarVoz.waitFor();
  assert.equal(await aceptarVoz.isChecked(), false);
  assert.equal(await boton('Llamar a Lya').isDisabled(), true);
  assert.deepEqual(inicios, []);
  assert.deepEqual(await microfonos(), []);
  await aceptarVoz.check();
  await boton('Llamar a Lya').click();
  await dialogo.getByText(saludo).waitFor();
  assert.deepEqual(inicios, [{ aceptado: true, version: VERSION_CONSENTIMIENTO_LLAMADA,
    usar_memoria: false, usar_agent_connect: false, probar_herramientas: true }]);
  assert.deepEqual(await microfonos(), ['live']);
  assert.equal(await boton('Anotar en esta pestaña').count(), 0);
  for (const texto of [otra, frase]) {
    canal.send(JSON.stringify({ type: 'user_transcript', user_transcription_event: { user_transcript: texto } }));
    await dialogo.getByText(texto).waitFor();
  }
  const anotar = dialogo.locator('.nb-reply').filter({ hasText: frase }).getByRole('button', { name: 'Anotar en esta pestaña' });
  await anotar.click();
  assert.equal(await notas.inputValue(), frase);
  await boton('Volver a conversar').click();
  await anotar.click();
  assert.equal(await notas.inputValue(), frase, 'Repetir la acción conserva una sola frase');
  const aceptarNotas = dialogo.getByRole('checkbox', { name: /Guardar el guion y estas notas/ });
  assert.equal(await aceptarNotas.isChecked(), false);
  assert.equal(await boton('Guardar en Podcast Factory').isDisabled(), true);
  assert.deepEqual(guardados, []);
  await aceptarNotas.check();
  await boton('Guardar en Podcast Factory').click();
  await dialogo.getByText(/Borrador creado/).waitFor();
  assert.deepEqual(guardados, [{ notas: frase, aceptado: true }]);
  assert.equal(await aceptarNotas.isChecked(), false);
  assert.deepEqual(cierres, []);
  await boton('Volver a conversar').click();
  const cerrado = page.waitForResponse(r => new URL(r.url()).pathname === rpc.cerrarAgente);
  await boton('Colgar').click();
  await cerrado;
  assert.deepEqual(await microfonos(), ['ended']);
  await page.reload();
  await page.getByRole('button', { name: 'Borrador editorial' }).click();
  assert.equal(await notas.inputValue(), frase);
  assert.equal(await aceptarNotas.isChecked(), false);
  assert.deepEqual(await microfonos(), []);
  assert.equal(inicios.length, 1);
  assert.equal(guardados.length, 1);
  assert.deepEqual(cierres, [{ conversation_id: conversacion }]);
  assert.deepEqual(inesperadas, []);
  assert.deepEqual(errores, []);
});
