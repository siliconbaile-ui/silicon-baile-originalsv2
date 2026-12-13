import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';

const origen = 'http://127.0.0.1:8797';
const salida = process.env.BITACORA_EVIDENCIA;
const captura = (page, nombre) => salida && page.screenshot({ path: join(salida, nombre + '.png') });

test('Vista Orbital · paseo silencioso, reducción de movimiento y audio ausente', { timeout: 60000 }, async t => {
  const browser = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, reducedMotion: 'no-preference' });
  let peticiones = 0;
  const imagenes = new Set();
  await page.route('**/*', r => {
    const url = new URL(r.request().url());
    if (url.origin !== origen) return r.abort();
    const vista = /\/(cabina|luna|saturno|voyager)-[^/]+\.webp$/.exec(url.pathname);
    if (vista) imagenes.add(vista[1]);
    if (url.pathname.startsWith('/_maqueta/')) {
      peticiones++;
      return r.fulfill({ status: 404 });
    }
    return r.continue();
  });
  await page.clock.install();
  await page.goto(origen + '/orbital-radio#vista-orbital');
  const nave = page.locator('.nb');
  await nave.waitFor();
  await page.waitForFunction(() => document.querySelector('.sb-panorama img')?.naturalWidth > 0);
  assert.deepEqual([...imagenes], ['cabina']);
  const escena = () => nave.getAttribute('data-escena');
  await page.clock.fastForward(26000);
  await page.locator('.nb[data-escena=luna]').waitFor();
  await page.waitForFunction(() => document.querySelector('.sb-panorama img[data-vista=luna]')?.naturalWidth > 0);
  assert.deepEqual([...imagenes], ['cabina', 'luna']);
  await page.getByRole('button', { name: 'Pausar vistas' }).click();
  await page.clock.fastForward(30000);
  assert.equal(await escena(), 'luna');
  await page.getByRole('button', { name: 'Reanudar vistas' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByText('Vista fija').waitFor({ state: 'attached' });
  await page.clock.fastForward(30000);
  assert.equal(await escena(), 'luna');
  assert.equal(peticiones, 0);
  await page.getByRole('button', { name: 'Escuchar', exact: true }).click();
  await page.getByText(/está sin audio/).waitFor();
  assert.equal(peticiones, 1);
  await page.getByRole('button', { name: 'Turno siguiente' }).click();
  assert.match(await page.locator('.nb-caption p').innerText(), /detrás de un dedo/);
});

test('Vista Orbital · recorrido privado con once pistas locales y recuperación', { timeout: 230000 }, async t => {
  const browser = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  const errores = [], post = [], metricasLocales = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror', e => errores.push(e.message.slice(0,140)));
  await page.route('**/*', route => {
    const r = route.request();
    if (new URL(r.url()).origin !== origen) return route.abort();
    if (r.method() === 'POST') {
      const path = new URL(r.url()).pathname;
      if (/^\/api\/apps\/[^/]+\/analytics\/track\/batch$/.test(path)
        || /^\/api\/app-logs\/[a-f0-9]{24}\/log-user-in-app\/orbital-radio$/.test(path)) {
        metricasLocales.push({ contieneNota: /Titán|Prueba de solicitud|atención humana/.test(r.postData() || '') });
        return route.abort();
      }
      post.push(path);
    }
    return route.continue();
  });
  const init = () => {
    window.ensayo = { mic: 0, inicios: [], finales: [], solapes: 0 };
    const sonando = new Set();
    navigator.mediaDevices.getUserMedia = async () => { window.ensayo.mic++; throw Error('No se permite micrófono.'); };
    const Real = window.Audio;
    window.Audio = class extends Real {
      constructor(src) {
        super(src);
        if (!src?.includes('/_maqueta/')) return;
        this.addEventListener('playing', () => {
          if (sonando.size && !sonando.has(this)) window.ensayo.solapes++;
          sonando.add(this);
          window.ensayo.inicios.push(src.slice(-6));
        });
        this.addEventListener('pause', () => sonando.delete(this));
        this.addEventListener('ended', () => { sonando.delete(this); window.ensayo.finales.push(src.slice(-6)); });
      }
    };
  };
  await page.addInitScript(init);
  const boton = name => page.getByRole('button', { name, exact: true });
  const nave = page.locator('.nb');
  const escena = () => nave.getAttribute('data-escena');
  const leer = () => page.evaluate(() => window.ensayo);
  const cerrar = () => page.keyboard.press('Escape');
  await page.goto(origen + '/orbital-radio');
  await page.waitForTimeout(1100);
  await captura(page, '00-radio');
  await page.getByRole('link', { name: 'Vista Orbital' }).click();
  await nave.waitFor();
  await page.waitForTimeout(1100);
  await captura(page, '01-escritorio');
  assert.equal((await leer()).inicios.length, 0);
  assert.equal((await leer()).mic, 0);
  assert.equal(await escena(), 'cabina');
  await boton('Pausar vistas').click();
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.sb-panorama').getAttribute('data-pausa'), 'true');
  await page.locator('.nb-route button').nth(2).click();
  assert.equal(await escena(), 'saturno');
  await captura(page, '02-saturno');
  const medidas = [];
  for (const [width,height] of [[1440,900],[1280,720],[390,844],[360,640],[320,568],[844,390]]) {
    await page.setViewportSize({ width,height });
    await page.waitForTimeout(200);
    const size = await page.evaluate(() => {
      const w = document.querySelector('.nb-window');
      const bloques = [...document.querySelectorAll('.nb-window button, .nb-window a, .nb-caption p, .nb-head, .nb-scene h1')];
      const b = w.getBoundingClientRect();
      return { pagina: document.documentElement.scrollHeight - innerHeight,
        ancho: document.documentElement.scrollWidth - innerWidth, clips: bloques.filter(el => {
          const r = el.getBoundingClientRect();
          return r.width && (r.bottom > b.bottom + 1 || r.top < b.top - 1 || r.left < b.left - 1 || r.right > b.right + 1);
        }).map(el => el.textContent.slice(0,24)) };
    });
    medidas.push({ width,height,...size });
    await captura(page,'vista-' + width);
  }
  console.log(JSON.stringify(medidas));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.nb-route button').first().click();
  await page.waitForTimeout(300);
  await captura(page,'03-movil');
  await boton('Guion y fuentes').click();
  assert.equal(await page.locator('.nb-line').count(),11);
  await captura(page,'04-guion');
  await cerrar();
  await boton('Conversar con Ambos').click();
  await page.getByLabel('Tu intervención').fill('¿Qué se oyó en Titán?');
  await boton('Consultar guion').click();
  assert.equal(await page.locator('.nb-reply').count(), 3);
  await captura(page,'05-conversar');
  await boton('Anotar en esta pestaña').click();
  assert.equal(await page.getByLabel('Notas del borrador').inputValue(), '¿Qué se oyó en Titán?');
  await cerrar();
  await page.locator('.nb-route button').nth(3).click();
  await page.reload();
  await nave.waitFor();
  assert.equal(await escena(), 'voyager');
  await boton('Borrador editorial').click();
  assert.equal(await page.getByLabel('Notas del borrador').inputValue(), '¿Qué se oyó en Titán?');
  await cerrar();
  await boton('Pedir hablar con una persona').click();
  await page.getByLabel('Tu intervención').fill('Prueba de solicitud sin envío.');
  await boton('Preparar solicitud').click();
  assert.match(await page.getByLabel('Notas del borrador').inputValue(), /atención humana/);
  await cerrar();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByText('Vista fija').waitFor({ state: 'attached' });
  await page.locator('.nb-route button').first().click();
  await boton('Escuchar').click();
  await page.waitForFunction(() => window.ensayo.inicios.length > 0);
  await page.waitForFunction(() => parseFloat(document.querySelector('.nb-route button i').style.width) > 0);
  await boton('Pausar').click();
  await boton('Reanudar').click();
  await boton('Repetir').waitFor({ timeout: 155000 });
  const qa = await leer();
  console.log(JSON.stringify({ qa, errores, post }));
  if (salida) await writeFile(join(salida,'recorrido.json'), JSON.stringify({ medidas, qa, errores, post, metricasLocales },null,2));
  assert.deepEqual(qa.finales, Array.from({length:11}, (_,i)=>String(i+1).padStart(2,'0')+'.mp3'));
  assert.equal(qa.solapes, 0);
  assert.equal(qa.mic, 0);
  assert.equal(await escena(), 'voyager');
  assert.deepEqual(post, []);
  assert.ok(metricasLocales.every(m => !m.contieneNota));
  assert.deepEqual(errores, []);
  for (const m of medidas) { assert.deepEqual(m.clips, []); assert.ok(m.pagina <= 1); assert.ok(m.ancho <= 1); }
  await page.getByRole('link', { name: 'Volver a Orbital Radio' }).click();
  await page.locator('.sb-orbital').waitFor();
});
