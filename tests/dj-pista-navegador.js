import test from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {join} from 'node:path';
import {crearWav} from '../src/lib/orbital-wav.js';

test('DJ-07 · mezclar, bailar y salir de la nave con el mismo transporte',{timeout:180000},async t=>{
  const browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  for(const width of [390,1440]){
    const p=await browser.newPage({viewport:{width,height:width===390?844:900},reducedMotion:'reduce'});
    const errores=[],envios=[];
    p.on('pageerror',e=>errores.push(e.message));
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.hostname!=='127.0.0.1'||/analytics|app-logs/.test(u.pathname))return r.abort();
      if(r.request().method()==='POST')envios.push(u.pathname);
      return r.continue();
    });
    await p.addInitScript(()=>{
      window.platos=[];
      const original=window.Audio;
      window.Audio=class extends original {constructor(...args){super(...args);window.platos.push(this);}};
    });
    const foto=nombre=>process.env.DJ_FOTOS&&p.screenshot({path:join(process.env.DJ_FOTOS,nombre+width+'.png')});
    const btn=name=>p.getByRole('button',{name,exact:true});
    p.setDefaultTimeout(20000);
    await p.goto('http://127.0.0.1:8798/orbital-radio#salon-orbital');
    await p.locator('canvas[data-tripulacion=b2bytes]').waitFor();
    await btn('Consola').click();
    await foto('mesa');
    await btn('Mirar atrás').click();
    await p.locator('canvas[data-giro="180"]').waitFor();
    await foto('popa');
    await btn('Mirar atrás').click();
    await p.locator('canvas[data-giro="0"]').waitFor();
    await btn('Empezar a mezclar').click();
    const archivo=(name,segundos)=>{
      const pcm=new Int16Array(segundos*16000);
      for(let i=0;i<pcm.length;i++)pcm[i]=1100*Math.sin(i*segundos/60);
      return {name,mimeType:'audio/wav',buffer:Buffer.from(crearWav(new Uint8Array(pcm.buffer)))};
    };
    await p.getByLabel('Añadir archivos a la lista').setInputFiles([archivo('Piloto.wav',7),archivo('Órbita.wav',24)]);
    await foto('lista');
    await btn('Mezclar con DJ Astroturista e ir a pista').click();
    await p.locator('.sbo[data-lugar=esclusa] .sbo-pulso').waitFor();
    await btn('Ver salón').waitFor();
    await foto('baile');
    await p.waitForFunction(()=>window.platos.some(a=>!a.paused&&a.currentTime>0));
    await p.waitForFunction(()=>window.platos.filter(a=>!a.paused).length===2);
    await p.locator('.sb-now strong').filter({hasText:'Órbita.wav'}).waitFor();
    await btn('Pausa o reproducción DJ').click();
    assert.ok(await p.evaluate(()=>window.platos.every(a=>a.paused)));
    await btn('Pausa o reproducción DJ').click();
    await p.getByRole('link',{name:'Volver al observatorio'}).click();
    await p.waitForFunction(()=>!document.querySelector('.sbo')&&window.platos.some(a=>!a.paused&&a.currentTime>2));
    assert.equal(await p.locator('.sb-now strong').textContent(),'Órbita.wav');
    assert.deepEqual(errores,[]);
    assert.deepEqual(envios,[]);
    await p.close();
  }
});
