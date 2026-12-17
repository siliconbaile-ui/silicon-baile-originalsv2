import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {join} from 'node:path';

const origen='http://127.0.0.1:8798';
test('NAV-10 · imagen lenta, fallo del módulo y reintento de los modelos sin salir del viaje',{timeout:110000},async t=>{
  const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',colorScheme:'dark'});
  p.setDefaultTimeout(19000);
  let fallo=true, modelo=0, motor=0, entregar;
  const luna=new Promise(resolve=>{entregar=resolve;});
  const foto=id=>process.env.DJ_FOTOS&&p.screenshot({path:join(process.env.DJ_FOTOS,id+'.png')});
  const btn=name=>p.getByRole('button',{name,exact:true});
  const link=name=>p.getByRole('link',{name,exact:true});
  await p.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.origin!==origen||/analytics|app-logs/.test(u.pathname))return r.abort();
    if(/\/luna-.*webp/.test(u.pathname))await luna;
    if(/\/salon-3d-.*\.js$/.test(u.pathname)){
      motor++;
      if(fallo)return r.fulfill({status:503,body:'',contentType:'text/javascript'});
    }
    if(/\/dj-astroturista.*gz$/.test(u.pathname)&&++modelo===1)return r.fulfill({status:503,body:''});
    return r.continue();
  });
  await p.goto(origen+'/orbital-radio');
  await link('Entrar a la nave').click();
  const pista=p.locator('.sb-player').first();
  const player=await pista.elementHandle();
  await p.locator('img[data-vista=cabina]').waitFor();
  await btn('Luna').click();
  await p.getByText('Cargando vista…').waitFor();
  await p.locator('img[data-vista=cabina]').waitFor();
  await btn('Saturno').click();
  await p.locator('img[data-vista=saturno]').waitFor();
  entregar();
  await p.waitForTimeout(200);
  await p.locator('img[data-vista=saturno]').waitFor();
  await link('Entrar al salón de Silicon Baile').click();
  await btn('Reintentar 3D').waitFor();
  await foto('reintento');
  fallo=false;
  await btn('Reintentar 3D').click();
  await p.waitForFunction(()=>document.querySelector('canvas[data-dj-modelo=blender]')||document.querySelector('[aria-label="Reintentar 3D"]'));
  assert.ok(motor>=2,'El navegador reutilizó el fallo del módulo');
  await p.locator('canvas[data-dj-modelo=blender]').waitFor();
  assert.equal(modelo,2);
  await btn('Caminar').click();
  const canvas=p.locator('canvas[data-paseo]');
  await canvas.waitFor();
  const z=await canvas.getAttribute('data-z');
  await canvas.evaluate(el=>{
    window.perdida=el.getContext('webgl2').getExtension('WEBGL_lose_context');
    window.perdida.loseContext();
  });
  await btn('Reintentar 3D').waitFor();
  await p.evaluate(()=>window.perdida.restoreContext());
  await p.locator('.sbo[data-vista="3d"]').waitFor();
  assert.equal(await canvas.getAttribute('data-z'),z);
  assert.ok(await player.evaluate(el=>el.isConnected));
  await foto('recuperado');
});
