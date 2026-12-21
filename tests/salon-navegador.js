import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { join } from 'node:path';
import { crearWav } from '../src/lib/orbital-wav.js';
const radio='http://127.0.0.1:8798/orbital-radio';
const foto=(p,id)=>process.env.BITACORA_EVIDENCIA && p.screenshot({path:join(process.env.BITACORA_EVIDENCIA,id+'.png')});

test('Salón · dos pisos, revisión de vídeo local y toma con dispositivo sintético', {timeout:120000},async t=>{
  const browser=await chromium.launch({channel:'msedge',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
  const errores=[],post=[],net=[];
  p.on('pageerror',e=>errores.push(e.message));
  p.setDefaultTimeout(16000);
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin!==new URL(radio).origin || u.pathname.includes('/analytics/') || u.pathname.includes('/app-logs/'))return r.abort();
    if(r.request().method()!=='GET')post.push(u.pathname);
    net.push(u.pathname);
    return r.continue();
  });
  await p.addInitScript(()=>{
    window.tomas=[];
    const mic=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=async opts=>{
      if(window.denegar)throw Error('denegado');
      const s=await mic(opts);
      window.tomas.push(s);
      return s;
    };
  });
  const btn=name=>p.getByRole('button',{name,exact:true});
  const link=name=>p.getByRole('link',{name,exact:true});
  await p.goto(radio);
  await link('Entrar a la nave').click();
  await link('Entrar al salón de Silicon Baile').waitFor();
  assert.ok(!net.some(n=>n.includes('salon-3d')));
  await link('Entrar al salón de Silicon Baile').click();
  await p.locator('.sbo[data-vista="3d"]').waitFor();
  await p.locator('canvas[data-tripulacion="b2bytes"]').waitFor();
  for(const [zona,planos] of [['Pista',['Balcón','Galería de estribor','Pista central']],['Mando',['Vista al club','Contraplano desde popa','Mirador']],
    ['Consola',['Mezclador','Desde la cabina','Escenario']],['Estudio',['Lya','Alfi','Mesa']]]) {
    await btn(zona).click();
    for(const nombre of planos) {
      await btn('Cambiar plano a '+nombre).click();
      await foto(p,'plano-'+nombre);
    }
    assert.equal(await p.locator('.sbo').getAttribute('data-plano'),'0');
  }
  assert.equal(await p.evaluate(()=>window.tomas.length),0);
  await btn('Consola').click();
  await btn('Empezar a mezclar').click();
  const mezcla=p.getByRole('dialog',{name:'Mi mezcla privada'});
  await btn('Mezclar a mano').click();
  const audio=mezcla.locator('audio');
  const pcm=new Uint8Array(32000*12);
  const wav=Buffer.from(crearWav(pcm));
  for(const lado of ['A','B']) {
    await mezcla.getByLabel('Abrir audio en '+lado).setInputFiles({name:lado+'.wav',mimeType:'audio/wav',buffer:wav});
  }
  assert.ok(await audio.evaluateAll(lista=>lista.length===2 && lista.every(a=>a.paused && a.src.startsWith('blob:'))));
  for(const lado of ['A','B']) await btn('Reproducir tornamesa '+lado).click();
  await p.waitForFunction(()=>[...document.querySelectorAll('dialog audio')].every(a=>!a.paused && a.currentTime>0));
  await mezcla.getByRole('slider',{name:'Crossfader'}).focus();
  await p.keyboard.press('End');
  await mezcla.getByText('A 0% · B 100%',{exact:true}).waitFor();
  const djManual=p.locator('canvas[data-dj-modelo=blender][data-dj-gesto=manual]');
  await djManual.and(p.locator('[data-dj-fader="1.00"]')).waitFor({state:'attached'});
  await p.keyboard.press('Home');
  await mezcla.getByText('A 100% · B 0%',{exact:true}).waitFor();
  await djManual.and(p.locator('[data-dj-fader="0.00"]')).waitFor({state:'attached'});
  assert.equal(await mezcla.getByRole('button',{name:/Enviar secuencia/}).count(),0);
  await foto(p,'mezcla-local');
  const elementos=await audio.elementHandles();
  await btn('Cerrar').click();
  for(const elemento of elementos) assert.ok(await elemento.evaluate(a=>a.paused && !a.isConnected));
  await btn('Mapa 2D').click();
  await p.locator('.sbo-mapa').getByText(/01 · Mando privado/).click();
  await p.locator('.sbo[data-lugar=mando]').waitFor();
  assert.equal(await p.locator('.sbo a[href*="b2bytes"]').count(),0);
  await btn('Mapa 2D').click();
  await p.locator('.sbo-mapa').getByText(/03 Crear/).click();
  await p.locator('.sbo[data-lugar=puente]').waitFor();
  await btn('Pista').click();
  if(process.env.SB001_LOCAL) {
    await btn('Ver corte local SB001').click();
    await p.getByLabel('Abrir corte local de SB001').setInputFiles(process.env.SB001_LOCAL);
    await btn('Mostrar fotogramas en el salón').click();
    await p.getByText('SB001 · Fotogramas locales').waitFor();
    await btn('Estudio').click();
    assert.equal(await p.getByRole('button',{name:/Cambiar plano/}).count(),0);
    assert.ok(await p.locator('video').evaluate(el=>el.paused));
  }
  for (const [nombre,w,h] of [['Pista',1440,900],['Consola',1280,800],['Estudio',1366,768],['Estudio',390,844],['Pista',360,640],['Estudio',320,568],['Mando',390,844],['Mando',1280,800],['Consola',844,390]]) {
    await p.setViewportSize({width:w,height:h});
    await btn(nombre).click();
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await foto(p,'sala-'+nombre+w);
    const fuera=await p.locator('.sbo').evaluate(s=>{
      const r=s.getBoundingClientRect();
      const fallos=[...s.querySelectorAll('button,a,h1')].filter(el=>{
        const t=el.getBoundingClientRect();
        return t.width && (t.left<r.left-1 || t.right>r.right+1 || t.bottom>r.bottom+1 || t.top<r.top-1);
      }).map(e=>e.textContent);
      if(document.documentElement.scrollHeight>innerHeight+1)fallos.push('scroll');
      return fallos;
    });
    assert.deepEqual(fuera,[],String(w));
  }
  await p.setViewportSize({width:1280,height:800});
  await p.keyboard.press('3');
  await p.locator('.sbo[data-lugar=puente]').waitFor();
  if(process.env.SB_ATLAS_LOCAL) {
    await btn('Ver corte local SB001').click();
    await p.getByLabel(/Retratos de Lya/).setInputFiles(process.env.SB_ATLAS_LOCAL);
    await p.getByText('B2Bytes · Retratos locales').waitFor();
    await foto(p,'duo-privado');
    await btn('Ver corte local SB001').click();
    await btn('Restaurar tripulación').click();
    await p.locator('canvas[data-tripulacion="b2bytes"]').waitFor();
    await btn('Cerrar').click();
  }
  await btn('Hablar con Lya y Alfi').click();
  await btn('Guía escrita').click();
  await p.getByPlaceholder('Tu idea para el episodio').fill('Una crónica de la órbita');
  await p.keyboard.press('4');
  await p.locator('.sbo[data-lugar=puente]').waitFor();
  await btn('Revisar con Alfi').click();
  await btn('Confirmar y abrir el estudio').click();
  await p.getByText('Objetivo confirmado · Una crónica de la órbita4').waitFor();
  assert.equal(await p.evaluate(()=>window.tomas.length),0);
  await p.evaluate(()=>{window.denegar=true;});
  await btn('Grabar mi voz').click();
  await p.getByText(/No se pudo obtener audio/).waitFor();
  await p.evaluate(()=>{window.denegar=false;});
  await btn('Grabar mi voz').click();
  await btn('Detener toma').waitFor();
  await p.waitForTimeout(1100);
  await btn('Detener toma').click();
  await p.getByLabel(/Qué quieres/).fill('Probar la acústica con una señal sintética');
  assert.ok(await p.evaluate(()=>window.tomas.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));
  await btn('Revisar con BRIE').click();
  await p.getByText(/Faltan revisión independiente/).waitFor();
  await btn('Cerrar').click();
  const bloqueo=p.waitForEvent('dialog');
  p.once('dialog',d=>d.dismiss());
  await link('Volver al observatorio').click();
  assert.match((await bloqueo).message(),/se perderá/);
  assert.equal(new URL(p.url()).hash,'#salon-orbital');
  await btn('Mi toma').click();
  assert.ok(await p.getByLabel('Escuchar mi toma').isVisible());
  await foto(p,'sala-revision');
  const [descarga]=await Promise.all([p.waitForEvent('download'),btn('Informe de la versión 1').click()]);
  if(process.env.BITACORA_EVIDENCIA)await descarga.saveAs(join(process.env.BITACORA_EVIDENCIA,'brie-sintetico.json'));
  await btn('Descartar').click();
  await btn('Cerrar').click();
  await p.emulateMedia({reducedMotion:'no-preference'});
  await btn('Pausar sala').click();
  await btn('Reanudar sala').click();
  await p.locator('canvas.sbo-lienzo').evaluate(c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await p.locator('.sbo[data-vista=plano]').waitFor();
  await p.locator('.sbo-mapa').getByText(/01 · Mando privado/).click();
  await p.getByText('Volver a la pestaña de B2Bytes',{exact:true}).waitFor();
  await link('Volver al observatorio').click();
  await link('Volver a Orbital Radio').click();
  await link('Entrar a la nave').waitFor();
  assert.deepEqual(errores,[]);
  assert.deepEqual(post,[]);
});
