import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { fromJSON } from 'seroval';
import { abrirFixture, cuentasStartupFixture } from './fixtures/base44-local.js';
import { resolverRpc } from './fixtures/rpc-local.js';

test('SB-S3 · Inicio → Salón → crear, anexar y releer con el Worker y el SDK reales sobre entidades locales', { timeout: 90000 }, async t => {
  const worker = 'http://127.0.0.1:8796';
  const fixture = await abrirFixture({ salon: true });
  t.after(fixture.close);
  const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] });
  t.after(() => browser.close());
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
  const { revisarDestinoSalon } = await resolverRpc('revisarDestinoSalon');
  const env = { 'Base44-App-Id':'fixture-sdd-local', 'Base44-Api-Url':fixture.origin,
    'Base44-Service-Authorization':'Bearer fixture-local', 'X-Data-Env':'dev' };
  const usuario = { ...cuentasStartupFixture.emisor, role:'admin' };
  const enviadas = [], errores = [];
  const foto = nombre => process.env.BITACORA_EVIDENCIA && p.screenshot({path:join(process.env.BITACORA_EVIDENCIA,nombre+'.png')});
  p.on('pageerror', e=>errores.push(e.message));
  p.setDefaultTimeout(12000);
  await p.addInitScript(() => {
    localStorage.setItem('base44_access_token','qa-local-emisor');
    window.micro = 0;
    navigator.mediaDevices.getUserMedia = async () => { window.micro++; throw Error('Micrófono inesperado'); };
  });
  await p.route('**/*', r => {
    const req = r.request(), url = new URL(req.url());
    if (url.origin !== worker) return r.abort();
    if (url.pathname.endsWith('/entities/User/me')) return r.fulfill({ json: usuario });
    if (req.method() !== 'GET') {
      if (url.pathname.includes('/analytics/') || url.pathname.includes('/app-logs/')) return r.fulfill({status:204});
      if (url.pathname !== revisarDestinoSalon) { errores.push(url.pathname); return r.abort(); }
      enviadas.push(fromJSON(req.postDataJSON()).data);
    }
    return r.continue({ headers: { ...req.headers(), ...env } });
  });
  const btn = name => p.getByRole('button',{name,exact:true});
  const aceptar = p.getByRole('checkbox',{name:/Autorizo guardar solo/});
  const input = p.getByLabel('Objetivo del episodio');
  const consultar = () => btn('Consultar Podcast Factory').click();
  await p.goto(worker + '/');
  await p.getByRole('link',{ name:'Salón 3D' }).click();
  await p.locator('.sbo').waitFor();
  assert.equal(p.url(), worker + '/orbital-radio#salon-orbital');
  await btn('Estudio').click();
  await btn('Mi toma').click();
  await input.fill('Dejar un silencio antes de Saturno.');
  assert.deepEqual(enviadas, []);
  await consultar();
  await aceptar.waitFor();
  assert.deepEqual(enviadas,[{accion:'consultar'}]);
  assert.ok(await btn('Crear borrador con nota').isDisabled());
  await aceptar.check();
  await input.fill('Dejar un silencio antes de la Luna.');
  await consultar();
  assert.equal(await aceptar.isChecked(),false);
  await aceptar.check();
  await foto('01-autorizar-nota');
  await btn('Crear borrador con nota').click();
  await p.getByText(/Nota confirmada en Base44/).waitFor();
  await p.setViewportSize({ width:390,height:844 });
  await input.fill('Cierre de Alfi.');
  await consultar();
  await aceptar.check();
  await btn('Añadir al borrador').click();
  await p.getByText(/Nota confirmada en Base44/).waitFor();
  await btn('Cerrar').click();
  await btn('Mi toma').click();
  await consultar();
  await p.getByText(/Esta nota ya está/).waitFor();
  await p.getByText('Notas guardadas').click();
  assert.equal(await p.locator('.sbo-editorial details p').innerText(),'Dejar un silencio antes de la Luna.\nCierre de Alfi.');
  await foto('02-relectura-movil');
  assert.equal(enviadas.filter(d=>d.accion==='guardar').length,2);
  assert.ok(!JSON.stringify(enviadas).includes('Saturno'));
  assert.equal(await p.evaluate(()=>window.micro),0);
  assert.deepEqual(errores,[]);
  assert.deepEqual(fixture.inesperadas,[]);
});
