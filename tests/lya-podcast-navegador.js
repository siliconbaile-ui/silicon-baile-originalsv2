import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { fromJSON } from 'seroval';
import { abrirFixture, cuentasStartupFixture } from './fixtures/base44-local.js';
import { resolverRpc } from './fixtures/rpc-local.js';
import { prepararPlanPodcast, estadoPlanPodcast } from '../src/lib/podcast-bloques.js';
import { crearWav, PCM_SEGMENT_BYTES } from '../src/lib/orbital-wav.js';

const worker = 'http://127.0.0.1:8796';
const tema = 'Observatorio ALMA en Chile';
const fuente = { titulo: 'Atacama', url: 'https://example.org/atacama' };
const voces = [{ id: 'voz-a', nombre: 'Catalina - Chilean Spanish' }, { id: 'voz-b', nombre: 'Vicente Valdés - Warm, Deep' }];
const titulo = 'El cielo de Atacama';
const original = 'Un observatorio en Atacama estudia el universo.';
const correccion = 'En Atacama, un observatorio estudia el universo.';
const guion = 'A: ¿Qué se investiga en Atacama?\nB: ' + original + '\nA: Es una ventana al universo.';

// El navegador comprueba el recorrido y los permisos. La pista local solo ejercita el reproductor.
test('AGT-03 / POD-05 · QA-56/57 · del chat al montaje con una única frase corregida', { timeout: 75_000 }, async t => {
  const fixture = await abrirFixture();
  t.after(fixture.close);
  const navegador = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => navegador.close());
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const headers = { 'Base44-App-Id': 'fixture-sdd-local', 'Base44-Service-Authorization': 'Bearer fixture-local', 'Base44-Api-Url': fixture.origin };
  const rpc = await resolverRpc('estadoVozPruebaLya', 'iniciarAgente', 'listaPanelPodcastLya', 'listarInvestigacionesLya',
    'ejecutarHerramientaLya', 'crearGuionPodcastLya', 'guardarPodcastLya', 'estadoEstudioPodcast', 'guardarProduccion',
    'planPodcastBloques', 'generarBloquePodcast', 'montarPodcastBloques');
  const capitulo = { id: 'capitulo-lya-qa', titulo, guion, updated_date: '2026-12-12T04:00:00.000000', archivo_id: '', notas_produccion: '' };
  const estados = new Map();
  const generadas = [], montajes = [], pasos = [];
  const pista = Buffer.from(crearWav(new Uint8Array(PCM_SEGMENT_BYTES)));

  await contexto.addInitScript(() => localStorage.setItem('base44_access_token', 'qa-local-emisor'));
  await contexto.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== worker) return route.abort();
    const responder = result => route.fulfill({ json: { result } });
    if (url.pathname.endsWith('/entities/User/me')) return route.fulfill({ json: { ...cuentasStartupFixture.emisor, role: 'admin' } });
    if (url.pathname === '/podcast-local.wav') return route.fulfill({ contentType: 'audio/wav', body: pista });
    if (url.pathname === rpc.estadoVozPruebaLya) return responder({
      enPruebas: true, vozHabitual: false, configurada: true, perfil: { listo: true, herramientas: 3, archivos: true },
    });
    if (url.pathname === rpc.iniciarAgente) {
      pasos.push('llamada inesperada');
      return responder({ disponible: false });
    }
    if (url.pathname === rpc.listaPanelPodcastLya) return responder({
      capitulos: pasos.includes('guardar') ? [capitulo] : [], voces, passport: true, disponibles: 2,
    });
    if (url.pathname === rpc.listarInvestigacionesLya) return responder({ investigaciones: [] });
    if (url.pathname === rpc.estadoEstudioPodcast) return responder({
      habilitado: true, voces, capitulos: [{ ...capitulo, revision: capitulo.updated_date }], restantes: 1000,
    });
    if (!Object.values(rpc).includes(url.pathname)) return route.continue({ headers: { ...req.headers(), ...headers } });
    const { data } = fromJSON(req.postDataJSON());
    if (url.pathname === rpc.ejecutarHerramientaLya) {
      assert.deepEqual(data, { nombre: 'sb_lya_buscar_web_v1', panel: true, parametros: { consulta: tema } });
      pasos.push('investigar');
      return responder({ ok: true, fuentes: [{ ...fuente, extracto: original }], lecturaPodcast: 'firma-prueba' });
    }
    if (url.pathname === rpc.crearGuionPodcastLya) {
      assert.deepEqual(data, { lectura: 'firma-prueba', extension: 'breve', indicaciones: '', aceptado: true });
      pasos.push('guion');
      return responder({ titulo, guion, referencias: [0, 1, 2].map(indice => ({ indice, fuente: 1 })),
        fuentes: [fuente], propuesta: 'firma-guion' });
    }
    if (url.pathname === rpc.guardarPodcastLya) {
      assert.deepEqual(data, { propuesta: 'firma-guion', aceptado: true });
      pasos.push('guardar');
      return responder({ capitulo });
    }
    assert.equal(data.id, capitulo.id);
    assert.equal(data.revision, capitulo.updated_date);
    if (url.pathname === rpc.guardarProduccion) {
      assert.equal(data.enviar, false);
      assert.equal(data.archivo_id, '');
      assert.equal(data.guion, guion.replace(original, correccion));
      capitulo.guion = data.guion;
      capitulo.updated_date = '2026-12-12T04:00:01.000000';
      pasos.push('corregir');
      return responder({ estado: 'en_produccion' });
    }
    assert.deepEqual(data.voces, ['voz-a', 'voz-b']);
    const plan = await prepararPlanPodcast(capitulo, data.voces);
    if (url.pathname === rpc.planPodcastBloques) return responder(estadoPlanPodcast(plan, estados, 1000));
    assert.equal(data.plan, plan.plan);
    if (url.pathname === rpc.generarBloquePodcast) {
      assert.equal(data.aceptado, true);
      const { huella } = plan.bloques[data.indice];
      assert.ok(!estados.has(huella), 'Una pista verificada no debe volver a solicitarse');
      generadas.push(data.indice);
      estados.set(huella, { estado: 'listo' });
      return responder({ estado: 'listo', huella, reutilizado: false });
    }
    assert.equal(url.pathname, rpc.montarPodcastBloques);
    assert.ok(plan.bloques.every(b => estados.has(b.huella)));
    montajes.push(plan.bloques.map(b => b.huella));
    return responder({ url: worker + '/podcast-local.wav?v=' + montajes.length, duracion_seg: 2, sha256: plan.plan });
  });

  const pagina = await contexto.newPage();
  pagina.setDefaultTimeout(12_000);
  await pagina.goto(worker + '/agent-connect');
  await pagina.getByText('Catalina disponible').waitFor();
  const campo = pagina.getByRole('textbox', { name: 'Mensaje para Lya' });
  await campo.fill('/podcast ' + tema);
  await campo.press('Control+Enter');
  const dialogo = pagina.getByRole('dialog');
  const boton = name => dialogo.getByRole('button', { name, exact: true });
  const capturar = async fase => {
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      await pagina.setViewportSize({ width, height });
      if (process.env.SDD_CAPTURAS) await pagina.screenshot({
        path: join(process.env.SDD_CAPTURAS, 'Lya-podcast-' + fase + '-' + width + '.png'), animations: 'disabled',
      });
      assert.ok(await dialogo.evaluate(el => el.scrollWidth <= el.clientWidth + 1), fase + ' · ' + width);
    }
  };
  assert.equal(await dialogo.getByRole('textbox', { name: 'Tema público' }).inputValue(), tema);
  assert.ok(await boton('Investigar tema').isDisabled());
  await capturar('investigacion');
  assert.deepEqual(pasos, []);
  await dialogo.getByRole('checkbox', { name: /Autorizo buscar/ }).check();
  await boton('Investigar tema').click();
  await boton('Crear guion').waitFor();
  assert.ok(await boton('Crear guion').isDisabled());
  assert.deepEqual(pasos, ['investigar']);
  await dialogo.getByRole('checkbox', { name: /Autorizo a Lya/ }).check();
  await boton('Crear guion').click();
  await boton('Guardar y elegir voces').waitFor();
  await capturar('propuesta');
  assert.deepEqual(pasos, ['investigar', 'guion']);
  await boton('Guardar y elegir voces').click();
  await boton('Calcular uso').click();
  const generar = boton('Generar 3 frases');
  await generar.waitFor();
  assert.ok(await generar.isDisabled());
  assert.equal(await dialogo.getByRole('textbox', { name: 'Frase 2' }).inputValue(), original);
  await capturar('editor');
  assert.deepEqual(generadas, []);
  assert.equal(montajes.length, 0);
  const autorizacion = dialogo.getByRole('checkbox', { name: /Autorizo el uso de/ });
  await autorizacion.check();
  await generar.click();
  const audio = dialogo.locator('audio[aria-label="Escuchar montaje privado"]');
  const probarAudio = async (version, reproductor = audio) => {
    await reproductor.waitFor();
    assert.ok((await reproductor.getAttribute('src')).endsWith('?v=' + version));
    assert.ok(await reproductor.evaluate(async el => {
      el.muted = true;
      await el.play();
      const activo = !el.paused && el.duration > 0;
      el.pause();
      return activo;
    }));
  };
  await probarAudio(1);
  assert.deepEqual(generadas, [0, 1, 2]);
  await dialogo.getByRole('textbox', { name: 'Frase 2' }).fill(correccion);
  assert.equal(await audio.count(), 0);
  await boton('Guardar y calcular').click();
  const regenerar = boton('Generar 1 frase');
  await regenerar.waitFor();
  await dialogo.getByText(correccion.length + ' caracteres nuevos', { exact: true }).waitFor();
  assert.ok(await regenerar.isDisabled());
  assert.equal(await autorizacion.isChecked(), false);
  assert.deepEqual(generadas, [0, 1, 2]);
  await autorizacion.check();
  await regenerar.click();
  await probarAudio(2);
  await pagina.keyboard.press('Escape');
  await dialogo.waitFor({ state: 'hidden' });
  const enChat = pagina.getByLabel('Escuchar podcast en el chat');
  await probarAudio(2, enChat);
  for (const [width, height] of [[320, 568], [390, 844], [1440, 900]]) {
    await pagina.setViewportSize({ width, height });
    if (process.env.SDD_CAPTURAS) await pagina.screenshot({
      path: join(process.env.SDD_CAPTURAS, 'Lya-podcast-escuchar-' + width + '.png'), animations: 'disabled',
    });
    assert.ok(await enChat.evaluate(el => {
      const marco = el.getBoundingClientRect();
      const cabecera = el.closest('.lya-console').querySelector('.lya-scene > header');
      const tarjeta = el.closest('.lya-episode').getBoundingClientRect();
      return cabecera.getBoundingClientRect().bottom <= tarjeta.top + 1 &&
        marco.x >= 0 && marco.right <= window.innerWidth && marco.top >= 0 && marco.bottom <= window.innerHeight;
    }), 'Reproductor en pantalla · ' + width);
  }
  await campo.fill('Lya, crea un podcast sobre ' + tema);
  await pagina.getByRole('button', { name: 'Abrir', exact: true }).click();
  assert.equal(await dialogo.getByRole('textbox', { name: 'Tema público' }).inputValue(), tema);
  assert.equal(await enChat.count(), 0);
  await dialogo.getByRole('button', { name: new RegExp(titulo) }).click();
  assert.equal(await dialogo.getByRole('textbox', { name: 'Frase 2' }).inputValue(), correccion);
  assert.deepEqual(generadas, [0, 1, 2, 1]);
  assert.equal(montajes.length, 2);
  const [primero, segundo] = montajes;
  assert.deepEqual(segundo.map((huella, i) => huella === primero[i]), [true, false, true]);
  assert.deepEqual(pasos, ['investigar', 'guion', 'guardar', 'corregir']);
  assert.equal(new URL(pagina.url()).pathname, '/agent-connect');
});
