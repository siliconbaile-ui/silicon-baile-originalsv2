import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const paquete = process.env.B2BYTES_PAQUETE;
const ensayo = 'http://127.0.0.1:8797';
const radio = 'http://127.0.0.1:8798';

test('Puerta de B2Bytes · el estudio abre y el borrador sigue a bordo', {
  timeout: 90000, skip: !paquete && 'B2BYTES_PAQUETE debe indicar el directorio local del ascenso.',
}, async t => {
  const browser = await chromium.launch({ channel: 'msedge' });
  t.after(() => browser.close());
  const casos = [
    { width: 1440, height: 900, capsula: 'red', destino: 'lobby' },
    { width: 360, height: 800, capsula: 'blue', destino: 'cowork' },
  ];
  for (const { width, height, capsula, destino } of casos) {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', serviceWorkers: 'block' });
    try {
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.protocol === 'file:' || [ensayo, radio].includes(url.origin)) return route.continue();
        return route.abort();
      });
      const origen = pathToFileURL(resolve(paquete, 'B2Bytes-Ascenso.html')).href;
      const piloto = pathToFileURL(resolve(paquete, 'Bitacora-01.html')).href;
      const nave = await context.newPage();
      await nave.goto(origen);
      await nave.locator('.lift-people button').nth(1).click();
      const borrador = 'El supervisor revisa el informe del viernes.';
      await nave.locator('.sample textarea').fill(borrador);
      await nave.locator('.sample .go').click();
      await nave.locator('.lift-primary').click();
      await nave.locator('[data-ride="' + capsula + '"]').click();
      await nave.locator('.nv[data-start="' + destino + '"] .nv-plan').waitFor();
      await nave.locator('.nv-case').last().click();
      assert.equal(await nave.locator('.nv-panel textarea').inputValue(), borrador);
      await nave.locator('.nv-return').click();
      await nave.locator('.nv-plan [data-key=radio]').click();
      assert.equal(await nave.locator('.nv-panel a').evaluate(a => a.href), piloto);

      const estudio = await context.newPage();
      const respuesta = await estudio.goto(radio + '/orbital-radio');
      assert.equal(respuesta.status(), 200);
      await estudio.getByRole('heading', { name: 'Orbital Radio', exact: true }).waitFor();
      assert.equal(await estudio.getByRole('link', { name: 'Vista Orbital' }).count(), 0);
      await estudio.goto(radio + '/orbital-radio#vista-orbital');
      assert.equal(await estudio.locator('.nb').count(), 0);
      await estudio.goto(ensayo + '/orbital-radio');
      await estudio.getByRole('link', { name: 'Vista Orbital' }).click();
      await estudio.locator('.nb[data-escena=cabina]').waitFor();
      assert.equal(await estudio.locator('audio').evaluateAll(nodes => nodes.every(node => node.paused)), true);
      await estudio.close();
      await nave.locator('.nv-return').click();
      await nave.locator('.nv-case').last().click();
      assert.equal(await nave.locator('.nv-panel textarea').inputValue(), borrador);
    } finally {
      await context.close();
    }
  }
});
