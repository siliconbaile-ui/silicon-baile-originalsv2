import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { ensayarPodcast } from '../scripts/podcast-ensayo.js';
import { abrirFixture, aporteRetirableFixture, cuentasStartupFixture } from './fixtures/base44-local.js';

const worker = 'http://127.0.0.1:8796';
test('SDD · escucha, estación y Startup Connect en el Worker local', { timeout: 90000 }, async t => {
  const fixture = await abrirFixture();
  t.after(fixture.close);
  const headers = { 'Base44-App-Id': 'fixture-sdd-local', 'Base44-Service-Authorization': 'Bearer fixture-local', 'Base44-Api-Url': fixture.origin };
  const estado = await fetch(worker + '/api/public/station/orbital/status', { headers });
  assert.equal((await estado.json()).state, 'off_air');
  for (const path of ['/api/public/episodes/episodio02', '/api/audio/archivo02', '/episodios/episodio02']) {
    const res = await fetch(worker + path, { headers });
    assert.equal(res.status, 404, path);
    assert.ok(!(await res.text()).includes('Borrador privado'));
  }
  const leerBiblioteca = async env => {
    const inicio = fixture.lecturas.length;
    const res = await fetch(worker + '/a-la-carta', { headers: { ...headers, 'X-Data-Env': env } });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(!fixture.lecturas.slice(inicio).some(tabla => ['ProgramaRadio', 'LocutorConfig'].includes(tabla)),
      'La primera respuesta HTML de la biblioteca no necesita parrilla ni locutor');
    return html;
  };
  const vacio = await leerBiblioteca('dev');
  assert.ok(vacio.includes('Este catálogo de prueba está vacío.'), 'Estado vacío específico del entorno de prueba');
  assert.ok(!vacio.includes('Primer episodio de prueba'), 'Los episodios de producción quedan fuera de dev');
  const radioVacia = await fetch(worker + '/orbital-radio', { headers: { ...headers, 'X-Data-Env': 'dev' } });
  assert.equal(radioVacia.status, 200);
  const htmlRadioVacia = await radioVacia.text();
  assert.match(htmlRadioVacia, /class="sb-orbital-listen sb-primary" disabled=""/);
  assert.ok(!htmlRadioVacia.includes('orbital-originales-vista'), 'La portada no presenta un episodio inexistente');
  fixture.prepararCatalogoDev();
  const poblado = await leerBiblioteca('dev');
  assert.ok(poblado.includes('Catálogo de prueba') && poblado.includes('Tonos de prueba'));
  assert.ok(!poblado.includes('Este catálogo de prueba está vacío.'));
  const produccion = await leerBiblioteca('prod');
  assert.ok(produccion.includes('Primer episodio de prueba') && !produccion.includes('Tonos de prueba'));
  assert.ok(!produccion.includes('Catálogo de prueba'));
  const rutaPrueba = worker + '/api/audio/desarrollo01';
  assert.equal((await fetch(rutaPrueba, { headers })).status, 404);
  const enDev = await fetch(rutaPrueba, { headers: { ...headers, 'X-Data-Env': 'dev', range: 'bytes=0-2' } });
  assert.equal(enDev.status, 206);
  assert.deepEqual([...new Uint8Array(await enDev.arrayBuffer())], [255, 251, 144]);
  const consultar = url => fetch(worker + '/api/public/episodes' + url, { headers });
  const p1 = await (await consultar('?limit=1')).json();
  assert.deepEqual(p1, { items: [{ id: 'episodio03', slug: 'episodio03', title: 'Segundo episodio de prueba' }], nextCursor: 'episodio03' });
  const p2 = await (await consultar('?limit=1&cursor=' + p1.nextCursor)).json();
  assert.deepEqual(p2, { items: [{ id: 'episodio01', slug: 'episodio01', title: 'Primer episodio de prueba' }], nextCursor: null });
  assert.equal((await consultar('?limit=101')).status, 404);
  assert.equal((await consultar('?cursor=')).status, 404);
  assert.deepEqual(await (await consultar('')).json(), { items: [...p1.items, ...p2.items], nextCursor: null });
  const ep = await fetch(worker + '/api/public/episodes/episodio01', { headers }).then(r => r.json());
  const bytes = await fetch(ep.enclosureUrl, { headers: { ...headers, range: 'bytes=0-2' } });
  assert.equal(bytes.status, 206);
  assert.deepEqual([...new Uint8Array(await bytes.arrayBuffer())], [255,251,144]);

  const browser = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => browser.close());
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await ctx.route('**/*', route => {
    if (new URL(route.request().url()).origin !== worker) return route.abort();
    return route.continue({ headers: { ...route.request().headers(), ...headers } });
  });
  await ctx.addInitScript(() => {
    window.solicitudesMic = 0;
    navigator.mediaDevices.getUserMedia = async () => { window.solicitudesMic++; throw new Error('Micrófono bloqueado en QA'); };
  });
  const page = await ctx.newPage();
  await page.goto(worker + '/?pais=Chile&sector=Mar&interes=pilotos');
  const fichas = page.getByRole('list', { name: 'Fichas aprobadas' }).getByRole('listitem');
  await page.getByText('14 fichas aprobadas', { exact: true }).waitFor();
  assert.equal(await fichas.count(), 12);
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
  await page.getByText('Página 2 de 2', { exact: true }).waitFor();
  assert.equal(await fichas.count(), 2);
  await page.getByRole('searchbox', { name: 'Interés declarado' }).fill('inexistente');
  await page.getByText('Ninguna ficha aprobada coincide con los filtros.').waitFor();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await page.getByText('15 fichas aprobadas', { exact: true }).waitFor();
  assert.equal(await page.getByText('Retirada QA', { exact: true }).count(), 0);
  assert.equal(await page.getByText('qa-titular-privado', { exact: true }).count(), 0);
  const marcas = page.getByRole('region', { name: 'Tecnología y programas' });
  await marcas.scrollIntoViewIfNeeded();
  assert.deepEqual(await marcas.getByRole('img').evaluateAll(logos => logos.map(logo => logo.alt)),
    ['ElevenLabs Grants', 'Neo4j®', 'Base44', 'GitHub']);
  await page.waitForFunction(() => [...document.querySelectorAll('.sb-stack-marcas img')].every(logo => logo.complete && logo.naturalWidth));
  const cabeEnVentana = (vista = page) => vista.evaluate(() => {
    const doc = document.scrollingElement;
    const player = document.querySelector('.sb-player').getBoundingClientRect();
    const marcas = document.querySelector('.sb-stack-footer').getBoundingClientRect();
    return doc.scrollWidth <= innerWidth + 1 && doc.scrollHeight <= innerHeight + 1
      && marcas.height <= 35 && marcas.bottom <= player.top + 1 && player.bottom <= innerHeight + 1;
  });
  assert.ok(await cabeEnVentana(), 'Directorio con marcas y reproductor en la misma ventana');
  await page.setViewportSize({ width: 360, height: 640 });
  assert.ok(await cabeEnVentana(), 'Directorio móvil sin desplazar el documento');
  await page.setViewportSize({ width: 1440, height: 900 });
  const vistaCompacta = await ctx.newPage();
  await vistaCompacta.setViewportSize({ width: 360, height: 640 });
  for (const ruta of ['/agent-connect', '/the-club', '/podcast-factory', '/mi-startup-passport']) {
    await vistaCompacta.goto(worker + ruta);
    await vistaCompacta.getByRole('region', { name: 'Tecnología y programas' }).waitFor();
    assert.ok(await cabeEnVentana(vistaCompacta), `${ruta} conserva marcas y reproductor en móvil`);
  }
  await vistaCompacta.close();
  await page.goto(worker + '/a-la-carta');
  await page.waitForLoadState('networkidle');
  fixture.lecturas.length = 0;
  await page.getByRole('link', { name: 'Primer episodio de prueba' }).click();
  const play = page.getByRole('button', { name: 'Escuchar episodio' });
  await play.waitFor();
  assert.ok(await page.locator('audio[hidden]').evaluate(a => a.paused && !a.currentSrc));
  await play.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('audio[hidden]')?.currentTime > 1);
  await page.evaluate(() => { window.reproductorInicial = document.querySelector('audio[hidden]'); });
  await page.locator('article').getByRole('link', { name: 'A la carta' }).click();
  assert.ok(await cabeEnVentana(), 'La biblioteca conserva el pie y el reproductor al navegar');
  assert.ok(await page.evaluate(() => window.reproductorInicial === document.querySelector('audio[hidden]') && !window.reproductorInicial.paused));
  assert.ok(!fixture.lecturas.includes('ProgramaRadio'), 'Volver a A la carta no consulta la parrilla');
  assert.ok(!fixture.lecturas.includes('LocutorConfig'), 'Volver a A la carta no consulta el locutor');
  await page.getByRole('link', { name: 'Volver a Orbital Radio' }).click();
  await page.getByText('Fuera del aire', { exact: true }).waitFor();
  assert.ok(fixture.lecturas.filter(tabla => tabla === 'ProgramaRadio').length <= 1, 'Orbital y el reproductor comparten una lectura de parrilla');
  const resumen = page.getByRole('complementary', { name: 'Estado de la estación' });
  await resumen.getByText('Sin señal en directo', { exact: true }).waitFor();
  await resumen.getByText('2 originales autorizados', { exact: true }).waitFor();
  await resumen.getByText('Reproduciendo', { exact: true }).waitFor();
  assert.equal(await resumen.getByRole('list').last().getByRole('listitem').count(), 1);
  await resumen.getByRole('button', { name: 'Ver todos', exact: true }).click();
  await page.getByRole('tab', { name: 'Originales', exact: true, selected: true }).waitFor();
  await page.getByRole('tab', { name: 'Radio', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.sb-orbital-cover .sb-vinyl-bg')?.naturalWidth > 0);
  assert.equal(await page.locator('.sb-orbital-cover .sb-record').evaluate(record => getComputedStyle(record).animationName), 'none');
  if (process.env.SDD_CAPTURE_DIR) {
    await page.screenshot({ path: join(process.env.SDD_CAPTURE_DIR, 'orbital-escritorio.png') });
  }
  for (const [width, height] of [[1440, 900], [1280, 720], [1024, 600], [768, 800], [390, 844], [360, 640], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const cabina = page.getByRole('tab', { name: 'Cabina', exact: true });
    assert.ok(await page.evaluate(() => {
      const doc = document.scrollingElement;
      const panel = document.querySelector('.sb-orbital').getBoundingClientRect();
      const player = document.querySelector('.sb-player').getBoundingClientRect();
      const marcas = document.querySelector('.sb-stack-footer').getBoundingClientRect();
      const portada = document.querySelector('.sb-orbital-cover').getBoundingClientRect();
      const accion = document.querySelector('.sb-orbital-listen').getBoundingClientRect();
      const resumen = document.querySelector('#orbital-panel-radio');
      const rail = document.querySelector('.sb-sidebar');
      return portada.height > 0 && accion.top >= portada.top && accion.bottom <= portada.bottom
        && (resumen.clientHeight === 0 || resumen.scrollHeight <= resumen.clientHeight + 1)
        && (rail.clientHeight === 0 || rail.scrollHeight <= rail.clientHeight + 1)
        && doc.scrollWidth <= innerWidth + 1 && doc.scrollHeight <= innerHeight + 1
        && panel.bottom <= player.top + 1 && panel.height > 0
        && [...document.querySelectorAll('.sb-stack-marca img')].every(logo => {
          const marca = logo.getBoundingClientRect();
          return marca.width > 0 && marca.left >= marcas.left - 1 && marca.right <= marcas.right + 1;
        });
    }), `Orbital debe caber en ${width} × ${height}`);
    assert.ok(await page.locator('.sb-orbital-listen').isVisible(), 'La acción de escucha sigue visible');
    const captura = width === 390 ? 'orbital-movil.png' : width === 844 ? 'orbital-horizontal.png' : null;
    if (captura && process.env.SDD_CAPTURE_DIR) {
      await page.screenshot({ path: join(process.env.SDD_CAPTURE_DIR, captura) });
    }
    await cabina.click();
    await page.getByRole('heading', { name: 'Prepara la mezcla' }).waitFor();
    assert.ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight + 1));
    await page.getByRole('tab', { name: 'Radio', exact: true }).click();
  }
  const radioTab = page.getByRole('tab', { name: 'Radio', exact: true });
  await radioTab.focus();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('heading', { name: 'Originales autorizados' }).waitFor();
  await page.getByRole('tab', { name: 'Parrilla', exact: true }).click();
  await page.getByRole('heading', { name: 'Parrilla de hoy · hora de Chile' }).waitFor();
  await radioTab.click();
  await page.setViewportSize({ width: 1440, height: 900 });
  assert.equal(await page.evaluate(() => window.solicitudesMic), 0);
  await page.waitForFunction(() => window.reproductorInicial?.isConnected && window.reproductorInicial.currentTime >= 3);
  await page.getByRole('contentinfo').getByRole('button', { name: 'Pausar', exact: true }).click();
  const pausado = await page.evaluate(() => window.reproductorInicial.currentTime);
  await page.goto(worker + '/episodios/episodio01');
  await play.waitFor();
  assert.ok(await page.locator('audio[hidden]').evaluate(a => a.paused && !a.currentSrc));
  await play.click();
  await page.waitForFunction(pos => document.querySelector('audio[hidden]')?.currentTime >= pos, Math.floor(pausado));
  assert.ok(await page.locator('audio[hidden]').evaluate(a => a.duration > 28 && a.duration < 34));
  assert.equal(await page.evaluate(() => window.solicitudesMic), 0);
  const schedule = await fetch(worker + '/api/public/station/orbital/schedule', { headers }).then(r => r.json());
  assert.equal(schedule.timezone, 'America/Santiago');
  assert.equal(schedule.slots.length, 7);
  assert.ok(schedule.slots.every(s => s.title === 'Bloque de prueba' && s.startsAt.endsWith('Z')));
  assert.equal((await fetch(worker + '/api/radio/ensayo', { headers })).status, 404);
  const dev = { ...headers, 'X-Data-Env': 'dev' };
  const clientes = await Promise.all([0, 1].map(async () => {
    const testCtx = await browser.newContext();
    await testCtx.route('**/*', route => new URL(route.request().url()).origin === worker
      ? route.continue({ headers: { ...route.request().headers(), ...dev } }) : route.abort());
    const testPage = await testCtx.newPage();
    await testPage.goto(worker + '/orbital-radio');
    return testPage;
  }));
  const móvil = clientes[1];
  await móvil.setViewportSize({ width: 390, height: 844 });
  await móvil.getByRole('tab', { name: 'Cabina', exact: true }).click();
  await móvil.getByRole('button', { name: 'Deck B', exact: true }).click();
  await móvil.getByRole('heading', { name: 'Tornamesa B' }).waitFor();
  assert.equal(await móvil.getByRole('heading', { name: 'Tornamesa A' }).isVisible(), false);
  assert.ok(await móvil.getByRole('slider', { name: 'Crossfader' }).isVisible());
  await móvil.setViewportSize({ width: 1440, height: 900 });

  await Promise.all(clientes.map(async visitante => {
    await visitante.getByText('Fuera del aire', { exact: true }).waitFor();
    await visitante.getByRole('tab', { name: 'Ensayo', exact: true }).click();
    await visitante.getByRole('heading', { name: 'Señal común de ensayo' }).waitFor();
    await visitante.getByRole('button', { name: 'Escuchar señal de ensayo' }).click();
    await visitante.getByText(/Principal del fixture · Segmento/).waitFor();
  }));
  const estados = await Promise.all(clientes.map(visitante => visitante.getByText(/· Segmento/).innerText()));
  const secuencias = estados.map(v => Number(v.split(' ').at(-1)));
  assert.ok(Math.abs(secuencias[0] - secuencias[1]) <= 1, estados.join(' / '));
  await clientes[0].getByRole('button', { name: 'Verificar señal' }).click();
  const control = clientes[0];
  await control.getByText(/Sonda conforme · audio editorial/).waitFor();
  await Promise.all(clientes.map(visitante => visitante.getByRole('button', { name: 'Detener ensayo' }).click()));
  const fallo = control.getByLabel('Ejercicio local de contingencia');
  await fallo.selectOption('primary');
  await control.getByRole('button', { name: 'Escuchar señal de ensayo' }).click();
  await control.getByText(/Reserva autorizada · Segmento/).waitFor();
  await control.getByRole('button', { name: 'Verificar señal' }).click();
  await control.getByText(/Sonda conforme · reserva/).waitFor();
  await fallo.selectOption('all');
  await control.getByRole('button', { name: 'Verificar señal' }).click();
  await control.getByText(/Ensayo suspendido/).waitFor();
  await fallo.selectOption('');
  await control.getByRole('button', { name: 'Verificar señal' }).click();
  await control.getByText(/Sonda conforme · audio editorial/).waitFor();
  await control.getByText('Registro de 72 horas', { exact: true }).click();
  await control.getByRole('button', { name: 'Iniciar registro 72 h' }).click();
  await control.getByText('Registro activo en este equipo').waitFor();
  await control.getByRole('tab', { name: 'Radio', exact: true }).click();
  await control.getByRole('tab', { name: 'Ensayo', exact: true }).click();
  await control.getByText('Registro activo en este equipo').waitFor();
  await control.getByRole('button', { name: 'Detener registro' }).click();

  const [emisor, receptor] = await Promise.all(['emisor', 'receptor'].map(async identidad => {
    const sesion = await browser.newContext();
    await sesion.addInitScript(token => localStorage.setItem('base44_access_token', token), 'qa-local-' + identidad);
    await sesion.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== worker) return route.abort();
      if (url.pathname.endsWith('/entities/User/me')) return route.fulfill({ json: cuentasStartupFixture[identidad] });
      return route.continue({ headers: { ...route.request().headers(), ...headers } });
    });
    return sesion.newPage();
  }));
  await Promise.all([emisor, receptor].map(p => p.goto(worker + '/agent-connect')));
  await Promise.all([emisor, receptor].map(p => p.getByText('Revisa tu Startup Passport', { exact: true }).waitFor()));
  assert.equal(await receptor.getByText(aporteRetirableFixture, { exact: true }).count(), 0);
  await emisor.getByText('Gestionar mis aportes anteriores', { exact: true }).click();
  await emisor.getByText(aporteRetirableFixture, { exact: true }).waitFor();
  emisor.once('dialog', dialog => dialog.accept());
  await emisor.getByRole('button', { name: 'Borrar mi aporte' }).click();
  await emisor.getByText(/Neo4j no confirmó todavía el borrado/).waitFor();
  assert.equal(await emisor.getByText(aporteRetirableFixture, { exact: true }).count(), 0);

  await emisor.goto(worker + '/?pais=México');
  await emisor.getByRole('list', { name: 'Fichas aprobadas' }).getByRole('button', { name: 'Solicitar conexión' }).click();
  const enviar = emisor.getByRole('button', { name: 'Enviar solicitud', exact: true });
  await enviar.waitFor();
  assert.equal(await enviar.isDisabled(), true);
  await emisor.getByRole('checkbox', { name: /ambas partes verán el correo/ }).check();
  await enviar.click();
  await emisor.getByRole('link', { name: 'Solicitud pendiente' }).waitFor();

  await receptor.goto(worker + '/solicitudes');
  const aceptar = receptor.getByRole('button', { name: 'Aceptar y compartir mi correo' });
  await aceptar.waitFor();
  assert.equal(await receptor.getByText(cuentasStartupFixture.emisor.email, { exact: true }).count(), 0);
  await aceptar.click();
  await receptor.getByText('No tienes solicitudes pendientes.').waitFor();
  await Promise.all([emisor, receptor].map(p => p.goto(worker + '/mis-conexiones')));
  await emisor.getByRole('link', { name: cuentasStartupFixture.receptor.email, exact: true }).waitFor();
  await receptor.getByRole('link', { name: cuentasStartupFixture.emisor.email, exact: true }).waitFor();
  await receptor.getByRole('button', { name: 'Retirar consentimiento' }).click();
  await receptor.getByText('Aún no tienes conexiones aceptadas.').waitFor();
  await emisor.reload();
  await emisor.getByText('Aún no tienes conexiones aceptadas.').waitFor();
  assert.equal(await emisor.getByRole('link', { name: cuentasStartupFixture.receptor.email, exact: true }).count(), 0);
  if (process.env.PODCAST_FFMPEG) {
    const raiz = resolve(tmpdir());
    const carpeta = await mkdtemp(join(raiz, 'sb-playout-p4-'));
    t.after(async () => {
      assert.equal(dirname(resolve(carpeta)), raiz);
      await rm(carpeta, { recursive: true });
    });
    const pauta = JSON.parse(await readFile(new URL('./fixtures/podcast-ensayo.json', import.meta.url), 'utf8'));
    const entrega = await ensayarPodcast(pauta, carpeta, { binario: process.env.PODCAST_FFMPEG });
    fixture.incorporarEnsayoPodcast(await readFile(join(entrega.trabajo, entrega.master.archivo)), entrega.master);
    const titular = await fetch(worker + '/api/public/episodes/episodioensayo', { headers }).then(r => r.json());
    assert.equal(titular.durationMs, entrega.master.duracionMs);
    assert.ok(titular.versionId.endsWith(entrega.master.sha256));
    await page.goto(worker + '/episodios/episodioensayo');
    await page.getByRole('button', { name: 'Escuchar episodio' }).click();
    await page.waitForFunction(duracion => {
      const audio = document.querySelector('audio[hidden]');
      return audio?.currentTime > 0 && Math.abs(audio.duration * 1000 - duracion) < 100;
    }, entrega.master.duracionMs);
  }
  assert.deepEqual(fixture.inesperadas, []);
});
