import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';

const salida = process.env.BITACORA_EVIDENCIA;
const radio = 'http://127.0.0.1:8798/orbital-radio';
const capturar = (page, nombre) => salida && page.screenshot({ path: join(salida, nombre + '.png') });

test('RAD-02 · observatorio sin sesión, sin cargar el piloto, con regreso y pausa', { timeout: 60000 }, async t => {
  const browser = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  page.setDefaultTimeout(8000);
  const fugas = [], errores = [], imagenes = new Set();
  page.on('pageerror', e => errores.push(e.message));
  await page.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin !== new URL(radio).origin || url.pathname.includes('/analytics/')) return route.abort();
    if (/^\/api\/app-logs\/[a-f0-9]{24}\/log-user-in-app\/orbital-radio$/.test(url.pathname)) {
      if (/borrador|guion|adjuntos|conversacion/i.test(req.postData() || '')) fugas.push('Datos de sesión en el registro');
      return route.abort();
    }
    if (/VistaOrbital-|_maqueta|EnsayoOrbital-/.test(url.pathname) || req.method() !== 'GET') fugas.push(url.pathname);
    const escena = /\/(cabina|luna|saturno|voyager)-[^/]+\.webp$/.exec(url.pathname);
    if (escena) imagenes.add(escena[1]);
    return route.continue();
  });
  await page.addInitScript(() => {
    window.activaciones = [];
    navigator.mediaDevices.getUserMedia = async () => { window.activaciones.push('mic'); throw Error(); };
    HTMLMediaElement.prototype.play = async () => { window.activaciones.push('audio'); };
  });
  await page.clock.install();
  const inicio = performance.now();
  await page.goto(radio, { waitUntil: 'domcontentloaded', timeout: 30000 });
  const link = name => page.getByRole('link', { name, exact: true });
  const boton = name => page.getByRole('button', { name, exact: true });
  const nave = page.getByRole('region', { name: 'Observatorio orbital' });
  await link('Entrar a la nave').waitFor();
  console.log('Radio local · acceso visible (ms)', Math.round(performance.now() - inicio));
  await capturar(page, 'radio');
  assert.equal(imagenes.size, 0);
  await link('Entrar a la nave').click();
  await nave.waitFor();
  await page.waitForFunction(() => document.querySelector('.sb-panorama img')?.naturalWidth > 0);
  assert.deepEqual([...imagenes], ['cabina']);
  await capturar(page, 'tierra');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.locator('.sb-mirador[data-pausa=true]').waitFor();
  await page.clock.fastForward(30000);
  assert.equal(await nave.getAttribute('data-escena'), 'cabina');
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.locator('.sb-mirador[data-pausa=false]').waitFor();
  await page.clock.fastForward(26000);
  await nave.locator('[data-vista=luna]').waitFor();
  await boton('Pausar viaje').click();
  await page.clock.fastForward(30000);
  assert.equal(await nave.getAttribute('data-escena'), 'luna');
  await boton('Reanudar viaje').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await nave.getByText('Vista fija').waitFor();
  await page.clock.fastForward(30000);
  assert.equal(await nave.getAttribute('data-escena'), 'luna');
  await nave.getByRole('navigation').getByRole('button', { name: 'Saturno' }).click();
  await page.waitForFunction(() => document.querySelector('[data-vista=saturno]')?.naturalWidth > 0);
  for (const [width, height] of [[1440,900],[1024,720],[390,844],[360,640],[320,568],[844,390]]) {
    await page.setViewportSize({ width, height });
    await capturar(page, 'observatorio-' + width);
    assert.deepEqual(await nave.evaluate(node => {
      const caja = node.getBoundingClientRect();
      const fuera = [...node.querySelectorAll('a, button, h1, p')].filter(el => {
        const r = el.getBoundingClientRect();
        return r.width && (r.bottom > caja.bottom+1 || r.top < caja.top-1 || r.left < caja.left-1 || r.right > caja.right+1);
      }).map(el => el.textContent);
      if (document.documentElement.scrollHeight > innerHeight+1 || document.documentElement.scrollWidth > innerWidth+1) fuera.push('scroll');
      return fuera;
    }), [], String(width));
  }
  await boton('Rumbo a las estrellas').click();
  await nave.locator('[data-vista=voyager]').waitFor();
  await link('Volver a Orbital Radio').click();
  await link('Entrar a la nave').waitFor();
  await page.goto(radio + '#vista-orbital');
  await nave.getByText(/piloto.*ensayo/i).waitFor();
  assert.equal(await page.locator('.nb, .nb-dialog').count(), 0);
  assert.deepEqual(await page.evaluate(() => window.activaciones), []);
  assert.deepEqual(fugas, []);
  assert.deepEqual(errores, []);
});

test('RAD-02 · fallo al cargar el módulo de la nave conserva el acceso a la radio', { timeout: 45000 }, async t => {
  const browser = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== new URL(radio).origin || /Observatorio-.*\.js$/.test(url.pathname)) return r.abort();
    return r.continue();
  });
  await page.goto(radio + '#observatorio');
  await page.getByText(/No se pudo abrir la nave/).waitFor({ timeout: 10000 });
  await page.getByRole('link', { name: 'Volver a Orbital Radio' }).click();
  await page.getByRole('heading', { name: 'Orbital Radio', exact: true }).waitFor();
});
