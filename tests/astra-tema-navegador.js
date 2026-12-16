import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { abrirFixture } from './fixtures/base44-local.js';

// Con el Worker de npm run preview:sdd. El catálogo y el MP3 silencioso son del fixture local.
const origen = 'http://127.0.0.1:8796';
const clave = 'sb-astra-theme';
const capturas = process.env.SDD_CAPTURE_DIR;
const selector = 'button.sb-theme-toggle';

async function comprobarTema(page, tema, alAbrir = false) {
  const boton = page.locator(`html[data-theme="${tema}"] ${selector}`);
  await boton.waitFor();
  const estado = await boton.evaluate(async el => {
    await document.fonts.ready;
    const r = el.getBoundingClientRect();
    return {
      inicial: window.temaAlCrearCuerpo,
      fondo: getComputedStyle(document.documentElement).getPropertyValue('--bg-canvas').trim().toLowerCase(),
      visible: r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1
        && el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)),
    };
  });
  if (alAbrir) assert.equal(estado.inicial, tema, 'El tema debe estar aplicado al aparecer el cuerpo, antes de hidratar');
  assert.equal(estado.fondo, tema === 'light' ? '#f7f6f3' : '#0b0c0f');
  assert.ok(estado.visible, 'El selector de tema está dentro de la ventana y libre de obstáculos');
}

async function comprobarAudio(page, cambiarTema) {
  await page.getByRole('button', { name: 'Escuchar originales', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('audio[hidden]')?.currentTime > 0.5);
  const audio = page.locator('audio[hidden]');
  const antes = await audio.evaluate(el => {
    window.audioOrbital = el;
    window.cortes = [];
    for (const evento of ['pause', 'emptied', 'loadstart', 'seeking']) {
      el.addEventListener(evento, () => window.cortes.push(evento));
    }
    return { fuente: el.currentSrc, tiempo: el.currentTime };
  });
  await cambiarTema();
  await page.waitForFunction(tiempo => document.querySelector('audio[hidden]')?.currentTime > tiempo, antes.tiempo + 0.25);
  assert.deepEqual(await audio.evaluate(el => ({
    mismo: el === window.audioOrbital, fuente: el.currentSrc, pausado: el.paused, cortes: window.cortes,
  })), { mismo: true, fuente: antes.fuente, pausado: false, cortes: [] });
}

test('Astra 6.3 · tema de Orbital Radio y continuidad del audio', async t => {
  const fixture = await abrirFixture();
  let browser;
  t.after(async () => {
    try {
      await browser?.close();
    } finally {
      await fixture.close();
    }
  });
  browser = await chromium.launch(process.env.SDD_CHROME ? { executablePath: process.env.SDD_CHROME } : { channel: 'msedge' });
  const headers = {
    'Base44-App-Id': 'fixture-sdd-local', 'Base44-Service-Authorization': 'Bearer fixture-local',
    'Base44-Api-Url': fixture.origin,
  };

  async function abrir(prueba, width, height, colorScheme, denegar = false) {
    const page = await browser.newPage({
      viewport: { width, height }, colorScheme, reducedMotion: 'reduce', hasTouch: width < 600, serviceWorkers: 'block',
    });
    prueba.after(() => page.close());
    page.setDefaultTimeout(15000);
    const errores = [];
    page.on('pageerror', e => errores.push(e.message));
    prueba.after(() => assert.deepEqual(errores, []));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origen || /analytics|app-logs/.test(url.pathname)) return route.abort();
      return route.continue({ headers: { ...route.request().headers(), ...headers } });
    });
    await page.addInitScript(({ clave, denegar }) => {
      const observar = new MutationObserver(() => {
        if (!document.body) return;
        window.temaAlCrearCuerpo = document.documentElement.dataset.theme;
        observar.disconnect();
      });
      observar.observe(document, { childList: true, subtree: true });
      if (!denegar) return;
      // Bloquear la preferencia sin alterar el almacenamiento de sesión ni el del SDK.
      for (const metodo of ['getItem', 'setItem']) {
        const original = Storage.prototype[metodo];
        Storage.prototype[metodo] = function (key, ...args) {
          if (this === localStorage && key === clave) throw new DOMException('Preferencia bloqueada', 'SecurityError');
          return original.call(this, key, ...args);
        };
      }
    }, { clave, denegar });
    const respuesta = await page.goto(origen + '/orbital-radio');
    assert.equal(respuesta.status(), 200);
    // El proveedor de sesión escribe al hidratar. Evita pulsar el botón durante el HTML estático.
    await page.waitForFunction(() => sessionStorage.getItem('siliconbaile:prototipo-v4:sesion') !== null);
    await comprobarTema(page, colorScheme, true);
    return page;
  }

  for (const [width, height, sistema] of [[390, 844, 'light'], [375, 812, 'dark'], [1440, 900, 'dark'], [320, 568, 'light']]) {
    await t.test(`${width}×${height} · sigue el sistema y conserva la elección manual`, async prueba => {
      const page = await abrir(prueba, width, height, sistema);
      const contrario = sistema === 'dark' ? 'light' : 'dark';
      const leer = () => page.evaluate(key => localStorage.getItem(key), clave);
      const foto = tema => capturas && page.screenshot({ path: join(capturas, `astra-radio-${width}-${tema}.png`) });
      await foto(sistema);
      await page.emulateMedia({ colorScheme: contrario });
      await comprobarTema(page, contrario);
      assert.equal(await leer(), null, 'Seguir al sistema no guarda una preferencia');
      await foto(contrario);
      const cambiar = async () => {
        await page.locator(selector).click();
        await comprobarTema(page, sistema);
        assert.equal(await leer(), sistema);
      };
      if (width === 390 || width === 1440) await comprobarAudio(page, cambiar);
      else await cambiar();
      await page.reload();
      await comprobarTema(page, sistema, true);
      assert.equal(await leer(), sistema);
    });
  }

  await t.test('El control funciona en memoria si se deniega la lectura y escritura de la preferencia', async prueba => {
    const page = await abrir(prueba, 390, 844, 'light', true);
    await page.locator(selector).click();
    await comprobarTema(page, 'dark');
    await page.reload();
    await comprobarTema(page, 'light', true);
  });
});
