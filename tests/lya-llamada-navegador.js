import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { strToU8, zipSync } from 'fflate';
import { fromJSON } from 'seroval';
import { abrirFixture, cuentasStartupFixture } from './fixtures/base44-local.js';

const worker = 'http://127.0.0.1:8796';
const conversacion = 'conv_lya_qa';

async function resolverRpc(...funciones) {
  const carpeta = 'dist/server/assets';
  const nombre = (await readdir(carpeta)).find(f => /server-fn-resolver.*\.js$/.test(f));
  assert.ok(nombre, 'Se necesita npm run build.');
  const codigo = await readFile(join(carpeta, nombre), 'utf8');
  const ids = new Map([...codigo.matchAll(/["']([0-9a-f]+)["']:\s*\{\s*functionName:\s*["'](\w+)_createServerFn_handler["']/g)]
    .map(([, id, funcion]) => [funcion, id]));
  return Object.fromEntries(funciones.map(funcion => {
    assert.ok(ids.has(funcion), 'La compilación debe exponer ' + funcion);
    return [funcion, '/_serverFn/' + ids.get(funcion)];
  }));
}

test('Lya · texto largo, archivos y video en la misma llamada simulada', { timeout: 75_000 }, async t => {
  const fixture = await abrirFixture();
  t.after(fixture.close);
  const navegador = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => navegador.close());
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const capturas = [];
  const adjuntos = [];
  let socket;
  const rpc = await resolverRpc('iniciarAgente', 'cargarAdjuntoPrivadoLya');
  const headers = { 'Base44-App-Id': 'fixture-sdd-local', 'Base44-Service-Authorization': 'Bearer fixture-local', 'Base44-Api-Url': fixture.origin };
  await contexto.addInitScript(() => {
    localStorage.setItem('base44_access_token', 'qa-local-emisor');
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      return context.createMediaStreamDestination().stream;
    };
  });
  await contexto.routeWebSocket('wss://lya-fixture.invalid/llamada', mock => {
    socket = mock;
    mock.onMessage(raw => {
      const frame = JSON.parse(raw);
      if (frame.user_audio_chunk) return;
      capturas.push(frame);
      if (frame.type === 'conversation_initiation_client_data') {
        mock.send(JSON.stringify({ type: 'conversation_initiation_metadata', conversation_initiation_metadata_event: { conversation_id: conversacion } }));
      }
    });
  });
  await contexto.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== worker) return route.abort();
    if (url.pathname === rpc.cargarAdjuntoPrivadoLya) {
      const formulario = await new Response(req.postDataBuffer(), { headers: { 'content-type': req.headers()['content-type'] } }).formData();
      const archivo = formulario.get('archivo');
      assert.equal(formulario.get('permiso'), 'permiso-fixture');
      adjuntos.push({ nombre: archivo.name, mime: archivo.type, bytes: archivo.size, texto: archivo.type === 'text/plain' ? await archivo.text() : null });
      const rechazado = archivo.name.startsWith('rechazar');
      return route.fulfill({ json: { result: rechazado
        ? { ok: false, estado: 422, mensaje: 'ElevenLabs rechazó el archivo por tamaño o formato.' }
        : { ok: true, id: 'file_' + adjuntos.length } } });
    }
    if (url.pathname === rpc.iniciarAgente) return route.fulfill({
      json: { result: {
        disponible: true, signed_url: 'wss://lya-fixture.invalid/llamada', variables: { nombre: 'QA' },
        adjuntos: { id: conversacion, permiso: 'permiso-fixture' },
      } },
    });
    if (url.pathname.endsWith('/entities/User/me')) return route.fulfill({ json: cuentasStartupFixture.emisor });
    return route.continue({ headers: { ...req.headers(), ...headers } });
  });

  const pagina = await contexto.newPage();
  await pagina.goto(worker + '/agent-connect');
  await pagina.getByRole('checkbox', { name: /Acepto transmitir mi voz/ }).check();
  assert.equal(await pagina.getByRole('checkbox', { name: /Usar Lya de prueba/ }).count(), 0);
  await pagina.getByRole('button', { name: 'Llamar a Lya', exact: true }).click();
  const editor = pagina.getByRole('form', { name: 'Chat privado con Lya' });
  const campo = editor.getByRole('textbox', { name: 'Mensaje para Lya' });
  await campo.waitFor();
  await editor.getByRole('button', { name: 'Silenciar micrófono' }).click();
  const largo = '🎙\n' + 'á'.repeat(19_990) + 'FINAL777';
  await campo.fill(largo + 'x');
  assert.ok(await editor.getByRole('button', { name: 'Enviar', exact: true }).isDisabled());
  await campo.fill(largo);
  const archivo = editor.locator('input[type=file]');
  const xml = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Documento de prueba 2027</w:t></w:r></w:p></w:body></w:document>';
  await archivo.setInputFiles([
    { name: 'guion.md', mimeType:'text/markdown', buffer: Buffer.from('# Guion de prueba\n42 startups') },
    { name: 'contrato.docx', mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: Buffer.from(zipSync({ 'word/document.xml': strToU8(xml) })) },
    { name: 'referencia.pdf', mimeType:'application/pdf', buffer: Buffer.from('%PDF-1.7\n%%EOF') },
  ]);
  assert.equal(adjuntos.length, 0);
  await campo.press('Control+Enter');
  await pagina.getByText('Tú · chat:', { exact: true }).waitFor();
  assert.deepEqual(adjuntos.map(a => [a.nombre, a.mime, a.texto]), [
    ['guion.md.txt', 'text/plain', '# Guion de prueba\n42 startups'],
    ['contrato.docx.txt', 'text/plain', 'Documento de prueba 2027'],
    ['referencia.pdf', 'application/pdf', null],
  ]);
  const mensaje = capturas.find(c => c.type === 'multimodal_message');
  assert.equal(mensaje.text.text, largo);
  assert.deepEqual(mensaje.files.map(f => f.file_id), ['file_1', 'file_2', 'file_3']);
  assert.deepEqual(mensaje.file, mensaje.files[0]);

  socket.send(JSON.stringify({ type: 'agent_response', agent_response_event: { event_id: 13, agent_response: 'Recibí el mensaje y tres adjuntos de prueba.' } }));
  await pagina.getByRole('button', { name: 'Respuesta útil' }).click();
  assert.ok(capturas.some(c => c.type === 'feedback' && c.event_id === 13 && c.score === 'like'));
  await campo.fill('Conserva el borrador.');
  await archivo.setInputFiles({ name: 'rechazar.pdf', mimeType:'application/pdf', buffer: Buffer.from('%PDF-1.7') });
  await editor.getByRole('button', { name: 'Enviar', exact: true }).click();
  await editor.getByRole('alert').getByText(/ElevenLabs rechazó/).waitFor();
  assert.equal(await campo.inputValue(), 'Conserva el borrador.');
  assert.equal(capturas.filter(c => c.type === 'multimodal_message').length, 1);
  await editor.getByRole('button', { name: 'Quitar rechazar.pdf' }).click();

  if (process.env.PODCAST_FFMPEG) {
    const temporal = await mkdtemp(join(tmpdir(), 'lya-video-'));
    t.after(() => rm(temporal, { recursive: true, force: true }));
    const video = join(temporal, 'escena.mp4');
    await promisify(execFile)(process.env.PODCAST_FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x100:rate=12', '-t', '1.5', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', video]);
    await archivo.setInputFiles([{ name: 'escena.mp4', mimeType: 'video/mp4', buffer: await readFile(video) }, {
      name: 'referencia.png', mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+fmWQAAAAASUVORK5CYII=', 'base64'),
    }]);
    await editor.getByRole('button', { name: 'Enviar', exact: true }).click();
    await pagina.getByRole('log', { name: 'Transcripción de la llamada' }).getByText('escena.mp4 · referencia.png', { exact: true }).waitFor();
    assert.equal(adjuntos.at(-2).nombre, 'escena.mp4.fotogramas.jpg');
    assert.equal(adjuntos.at(-2).mime, 'image/jpeg');
    assert.ok(adjuntos.at(-2).bytes > 2000);
    assert.equal(adjuntos.at(-1).mime, 'image/png');
  }
  for (const [width, height] of [[1440, 900], [390, 844], [360, 640], [320, 568]]) {
    await pagina.setViewportSize({ width, height });
    const limites = await pagina.evaluate(() => ({
      viewport: innerHeight, documento: document.scrollingElement.scrollHeight,
      boton: document.querySelector('.sb-lya-composer button[type=submit]').getBoundingClientRect().bottom,
      pie: document.querySelector('.sb-stack-footer').getBoundingClientRect().top,
    }));
    assert.equal(limites.documento, limites.viewport, `${width} × ${height}`);
    assert.ok(limites.boton <= limites.pie + 1, `Enviar sigue visible a ${width} × ${height}`);
  }
  await pagina.getByRole('button', { name: 'Colgar' }).click();
  assert.equal(await editor.count(), 0);
  await pagina.getByRole('checkbox', { name: /Acepto transmitir mi voz/ }).check();
  await pagina.getByRole('button', { name: 'Llamar de nuevo' }).click();
  await campo.waitFor();
  await socket.close({ code: 1011, reason: 'Fallo simulado' });
  await pagina.getByText(/Se interrumpió la llamada .*1011/).waitFor();
  assert.equal(await editor.count(), 0);
});

test('Lya · la voz habitual apagada permite elegir una prueba con consentimiento propio', { timeout: 60_000 }, async t => {
  const fixture = await abrirFixture();
  t.after(fixture.close);
  const navegador = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => navegador.close());
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const rpc = await resolverRpc('estadoVozPruebaLya', 'iniciarAgente');
  const headers = { 'Base44-App-Id': 'fixture-sdd-local', 'Base44-Service-Authorization': 'Bearer fixture-local', 'Base44-Api-Url': fixture.origin };
  const intentos = [];
  await contexto.addInitScript(() => localStorage.setItem('base44_access_token', 'qa-local-emisor'));
  await contexto.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== worker) return route.abort();
    if (url.pathname.endsWith('/entities/User/me')) {
      return route.fulfill({ json: { ...cuentasStartupFixture.emisor, role: 'admin' } });
    }
    if (url.pathname === rpc.estadoVozPruebaLya) {
      return route.fulfill({ json: { result: { enPruebas: true, vozHabitual: false, configurada: true, perfil: { listo: true } } } });
    }
    if (url.pathname === rpc.iniciarAgente) {
      intentos.push(fromJSON(req.postDataJSON()).data);
      return route.fulfill({ json: { result: { disponible: false, motivo: 'Prueba detenida antes de abrir el micrófono.' } } });
    }
    return route.continue({ headers: { ...req.headers(), ...headers } });
  });
  const pagina = await contexto.newPage();
  await pagina.goto(worker + '/agent-connect');
  await pagina.getByText('Voz habitual apagada').waitFor();
  await pagina.getByText(/Catalina \(Chile\)/).waitFor();
  assert.equal(await pagina.getByText(/Probar voz chilena · Marcela/).count(), 0);
  const modo = pagina.getByRole('checkbox', { name: 'Usar Lya de prueba con herramientas' });
  const permiso = pagina.getByRole('checkbox', { name: /Acepto transmitir mi voz/ });
  const llamar = pagina.getByRole('button', { name: 'Llamar a Lya de prueba' });
  await permiso.check();
  assert.ok(await llamar.isDisabled());
  await permiso.uncheck();
  await modo.check();
  await pagina.getByText(/Autorizo a Lya a buscar temas públicos en Wikimedia/).waitFor();
  assert.ok(await llamar.isDisabled());
  assert.equal(intentos.length, 0);
  await permiso.check();
  await llamar.click();
  await pagina.getByText('Prueba detenida antes de abrir el micrófono.').waitFor();
  assert.equal(intentos.length, 1);
  assert.equal(intentos[0].probar_herramientas, true);
  assert.equal(intentos[0].aceptado, true);
  assert.equal(intentos[0].usar_memoria, false);
  assert.equal(intentos[0].usar_agent_connect, false);
  assert.equal(await permiso.isChecked(), false);
  assert.equal(await modo.isChecked(), false);
});

test('Lya · investiga fuera de la llamada y conserva solo el aprendizaje confirmado', { timeout: 60_000 }, async t => {
  const fixture = await abrirFixture();
  t.after(fixture.close);
  const navegador = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => navegador.close());
  const contexto = await navegador.newContext({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  const headers = { 'Base44-App-Id': 'fixture-sdd-local', 'Base44-Service-Authorization': 'Bearer fixture-local', 'Base44-Api-Url': fixture.origin };
  const rpc = await resolverRpc('listarInvestigacionesLya', 'iniciarInvestigacionLya', 'actualizarInvestigacionLya',
    'guardarAprendizajeInvestigacionLya', 'estadoMemoriaParaLlamada');
  const consulta = 'Convocatorias públicas para energía limpia de Chile';
  const aprendizaje = 'Revisar las convocatorias de energía para próximos pilotos.';
  let resultadoListo = false;
  let investigacion = null;
  let guardados = 0;
  let lecturasEstado = 0;
  await contexto.addInitScript(() => localStorage.setItem('base44_access_token', 'qa-local-emisor'));
  await contexto.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== worker) return route.abort();
    const responder = result => route.fulfill({ json: { result } });
    if (url.pathname.endsWith('/entities/User/me')) return route.fulfill({ json: cuentasStartupFixture.emisor });
    if (url.pathname === rpc.listarInvestigacionesLya) return responder({ investigaciones: investigacion ? [investigacion] : [] });
    if (url.pathname === rpc.iniciarInvestigacionLya) {
      const { data } = fromJSON(req.postDataJSON());
      assert.deepEqual(Object.keys(data).sort(), ['aceptado', 'consulta', 'solicitud_id', 'version']);
      assert.equal(data.version, 'investigacion-publica-lya-v2');
      assert.equal(data.consulta, consulta);
      assert.equal(data.aceptado, true);
      assert.match(data.solicitud_id, /^[0-9a-f-]{36}$/);
      investigacion = { id: 'investigacion-qa', consulta, estado: 'en_curso', grafo: 'consultado', guardada: false };
      return responder({ investigacion });
    }
    if (url.pathname === rpc.actualizarInvestigacionLya) {
      lecturasEstado += 1;
      assert.deepEqual(fromJSON(req.postDataJSON()).data, { id: 'investigacion-qa' });
      if (resultadoListo) investigacion = { ...investigacion, estado: 'completada', resumen: 'Informe de prueba.',
        fuentes: [{ titulo: 'Portal público', url: 'https://example.org/informe' }, { titulo: 'Enlace no válido', url: 'javascript:void(0)' }] };
      return responder({ investigacion });
    }
    if (url.pathname === rpc.estadoMemoriaParaLlamada) return responder({ permitida: true, grafoDisponible: true, cantidad: 0 });
    if (url.pathname === rpc.guardarAprendizajeInvestigacionLya) {
      assert.deepEqual(fromJSON(req.postDataJSON()).data, { id: 'investigacion-qa', texto: aprendizaje, aceptado: true });
      guardados += 1;
      investigacion = { ...investigacion, guardada: true };
      return responder({ investigacion });
    }
    return route.continue({ headers: { ...req.headers(), ...headers } });
  });

  const pagina = await contexto.newPage();
  await pagina.goto(worker + '/agent-connect');
  const botonAbrir = pagina.getByRole('button', { name: 'Investigar con Lya' });
  await botonAbrir.click();
  const dialogo = pagina.getByRole('dialog');
  await dialogo.getByRole('textbox', { name: 'Tema público' }).fill(consulta);
  const empezar = dialogo.getByRole('button', { name: 'Iniciar investigación' });
  assert.ok(await empezar.isDisabled());
  await dialogo.getByRole('checkbox', { name: 'Autorizo buscar el tema en Wikimedia y Google News y leer una página pública con ElevenLabs.' }).check();
  await empezar.click();
  await dialogo.getByRole('heading', { name: consulta }).waitFor();
  await pagina.waitForFunction(() => [...document.querySelectorAll('[role=dialog] button')].some(el => el.textContent.trim() === 'Actualizar estado' && !el.disabled));
  assert.ok(lecturasEstado > 0);
  resultadoListo = true;
  await dialogo.getByRole('button', { name: 'Actualizar estado' }).click();
  await dialogo.getByText('Informe de prueba.').waitFor();
  assert.equal(await dialogo.getByRole('link', { name: 'Portal público' }).getAttribute('href'), 'https://example.org/informe');
  assert.equal(await dialogo.getByText('Enlace no válido').count(), 0);
  assert.equal(guardados, 0);
  await dialogo.getByRole('textbox', { name: '¿Qué quieres que Lya recuerde?' }).fill(aprendizaje);
  const conservar = dialogo.getByRole('button', { name: 'Guardar aprendizaje' });
  assert.ok(await conservar.isDisabled());
  await dialogo.getByRole('checkbox', { name: 'Guardar este texto como recuerdo privado para futuras llamadas.' }).check();
  await conservar.click();
  await dialogo.getByText('Aprendizaje guardado en tu memoria personal').waitFor();
  assert.equal(guardados, 1);
  assert.equal(await pagina.evaluate(() => document.scrollingElement.scrollHeight), 568);
  await pagina.keyboard.press('Escape');
  await dialogo.waitFor({ state: 'hidden' });
  await botonAbrir.click();
  await dialogo.getByRole('button', { name: new RegExp(consulta) }).click();
  await dialogo.getByText('Aprendizaje guardado en tu memoria personal').waitFor();
});
