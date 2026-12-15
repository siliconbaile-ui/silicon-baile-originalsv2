import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { abrirFixture } from './fixtures/base44-local.js';
import { mkdir } from 'node:fs/promises';
test('COM-01 · oferta, cálculo y descarga privada a escritorio y móvil',{timeout:90000},async t=>{
 const f=await abrirFixture();t.after(f.close);
 const browser=await chromium.launch({channel:'msedge'});t.after(()=>browser.close());
 for(const width of [1440,390]){
  const p=await browser.newPage({viewport:{width,height:width===390?844:900},reducedMotion:'reduce'});
  const errores=[],posts=[];p.on('pageerror',e=>errores.push(e.message));
  await p.route('**/*',route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.origin!=='http://127.0.0.1:8796')return route.abort();
   if(u.pathname.includes('/analytics/')||u.pathname.includes('/app-logs/'))return route.abort();
   if(req.method()==='POST')posts.push(u.pathname);
   return route.continue({headers:{...req.headers(),'Base44-App-Id':'fixture-sdd-local','Base44-Api-Url':f.origin}});
  });
  await p.goto('http://127.0.0.1:8796/servicios');
  await p.getByRole('heading',{name:'Tu historia merece escucharse.'}).waitFor();
  const app=p.locator('.sc-oferta');
  const btn=name=>app.getByRole('button',{name,exact:true});
  await btn('Ver las 12 áreas').click();
  assert.equal(await p.locator('.sc-areas article').count(),12);
  await btn('Cerrar detalles').click();
  await app.locator('.sc-pasos button').nth(1).click();
  await btn('Configurar Brand Radio mensual').click();
  await app.getByText('40 min',{exact:true}).waitFor();
  await app.getByText('80 inserciones en total',{exact:true}).waitFor();
  await app.getByText('Simular con un precio recibido').click();
  await app.getByLabel('Precio por inserción').fill('1000');
  await app.getByLabel('Producción por pieza').fill('5000');
  await app.getByLabel('Piezas distintas').fill('2');
  await btn('Revisar mi propuesta').click();
  await app.locator(width===390?'.sc-resumen-movil':'.sc-total').getByText('90.000 CLP',{exact:true}).waitFor();
  const descarga=p.waitForEvent('download');
  await btn('Descargar solicitud').click();
  assert.equal((await descarga).suggestedFilename(),'solicitud-siliconbaile.md');
  assert.ok(await p.evaluate(()=>document.scrollingElement.scrollHeight<=innerHeight+1));
  assert.deepEqual(errores,[]);
  assert.deepEqual(posts,[]);
  if(process.env.COM_EVIDENCIA){await mkdir(process.env.COM_EVIDENCIA,{recursive:true});await p.screenshot({path:process.env.COM_EVIDENCIA+'/propuesta-'+width+'.png'});}
  await app.locator('.sc-pasos button').nth(0).click();
  if(process.env.COM_EVIDENCIA)await p.screenshot({path:process.env.COM_EVIDENCIA+'/servicios-'+width+'.png'});
  await p.close();
 }
});

