import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { strToU8, zipSync } from 'fflate';
import { abrirFixture, cuentasStartupFixture } from './fixtures/base44-local.js';

const worker = 'http://127.0.0.1:8796';
const conversacion = 'conv_lya_qa';

async function iniciarRpc() {
  const carpeta = 'dist/server/assets';
  const nombre = (await readdir(carpeta)).find(f => /server-fn-resolver.*\.js$/.test(f));
  assert.ok(nombre, 'Se necesita npm run build.');
  const codigo = await readFile(join(carpeta, nombre), 'utf8');
  const id = codigo.match(/["']([0-9a-f]+)["']:\s*\{\s*functionName:\s*["']iniciarAgente_createServerFn_handler["']/)?.[1];
  assert.ok(id, 'La compilación debe exponer iniciarAgente.');
  return '/_serverFn/' + id;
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
  const rpc = await iniciarRpc();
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
    if (url.href === `https://api.elevenlabs.io/v1/convai/conversations/${conversacion}/files`) {
      const formulario = await new Response(req.postDataBuffer(), { headers: { 'content-type': req.headers()['content-type'] } }).formData();
      const archivo = formulario.get('file');
      adjuntos.push({ nombre: archivo.name, mime: archivo.type, bytes: archivo.size, texto: archivo.type === 'text/plain' ? await archivo.text() : null });
      const rechazado = archivo.name.startsWith('rechazar');
      return route.fulfill({ status: rechazado ? 422 : 200, json: { file_id: 'file_' + adjuntos.length }, headers: { 'access-control-allow-origin': worker } });
    }
    if (url.origin !== worker) return route.abort();
    if (url.pathname === rpc) return route.fulfill({
      json: { result: { disponible: true, signed_url: 'wss://lya-fixture.invalid/llamada', variables: { nombre: 'QA' } } },
    });
    if (url.pathname.endsWith('/entities/User/me')) return route.fulfill({ json: cuentasStartupFixture.emisor });
    return route.continue({ headers: { ...req.headers(), ...headers } });
  });

  const pagina = await contexto.newPage();
  await pagina.goto(worker + '/agent-connect');
  await pagina.getByRole('checkbox', { name: /Acepto transmitir mi voz/ }).check();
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
});
