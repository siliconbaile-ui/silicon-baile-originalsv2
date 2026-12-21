import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {join} from 'node:path';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {crearWav} from '../src/lib/orbital-wav.js';

const origen='http://127.0.0.1:8798';
const audio=(name,hz)=>{
  const pcm=new Int16Array(23*16000);
  for(let i=0;i<pcm.length;i++)pcm[i]=820*Math.sin(i*hz*Math.PI/8000);
  return {name,mimeType:'audio/wav',buffer:Buffer.from(crearWav(new Uint8Array(pcm.buffer)))};
};

test('NAV-09 y DJ-09 · reemplazo de marco, mezcla, baile y retorno explícito', {timeout:300000}, async t=>{
  const canal=process.env.DJ_BROWSER_CHANNEL||'msedge';
  const browser=await chromium.launch({...(canal==='chromium'?{}:{channel:canal}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const carpeta=await mkdtemp(join(tmpdir(),'silicon-relevo-'));
  t.after(()=>rm(carpeta,{recursive:true,force:true}));
  const [pistaA,pistaB,entrevista,cierre]=await Promise.all([
    audio('Cabina-A.wav',330),audio('Cabina-B.wav',440),audio('Entrevista EST-03.wav',220),audio('Cierre EST-03.wav',550),
  ].map(async ({name,buffer})=>{
    const ruta=join(carpeta,name);
    await writeFile(ruta,buffer);
    return ruta;
  }));
  for(const width of [390,1440]){
    const mobile=width===390;
    const p=await browser.newPage({viewport:{width,height:mobile?844:900},reducedMotion:mobile?'reduce':'no-preference',hasTouch:mobile,colorScheme:'dark'});
    p.setDefaultTimeout(32000);
    const errores=[],post=[];
    p.on('pageerror',e=>errores.push(e.message));
    p.on('console',msg=>{if(/THREE.WebGLProgram|THREE.WebGLRenderer: Context Lost|GL_INVALID|Shader Error/.test(msg.text()))errores.push(msg.text());});
    await p.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origen||/analytics|app-logs/.test(url.pathname))return route.abort();
      if(url.pathname==='/prueba-marco')return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}iframe{width:100vw;height:100vh;display:block;border:0}</style><iframe src="/orbital-radio"></iframe>'});
      // Solo la réplica en memoria acepta el marco local del mismo origen.
      if(url.pathname==='/orbital-radio' && route.request().resourceType()==='document'){
        const respuesta=await route.fetch();
        const headers=respuesta.headers();
        headers['content-security-policy']=headers['content-security-policy'].replace("frame-ancestors 'none'","frame-ancestors 'self'");
        return route.fulfill({response:respuesta,headers});
      }
      if(route.request().method()!=='GET')post.push(url.pathname);
      return route.continue();
    });
    await p.addInitScript(()=>{
      window.platos=[];
      const AudioBase=window.Audio;
      window.Audio=class extends AudioBase{constructor(...args){super(...args);window.platos.push(this);}};
    });
    const f=p.frameLocator('iframe');
    const btn=name=>f.getByRole('button',{name,exact:typeof name==='string'});
    const link=name=>f.getByRole('link',{name,exact:true});
    const shot=nombre=>process.env.DJ_FOTOS&&p.screenshot({path:join(process.env.DJ_FOTOS,nombre+width+'.png')});
    const reemplazar=()=>p.locator('iframe').evaluate(n=>n.replaceWith(n.cloneNode()));
    const marco=()=>p.frames().find(fr=>fr.url().includes('/orbital-radio'));
    const glb=/\/(?:viajero|dj-astroturista)[^/]*\.gz(?:\?.*)?$/;
    if(mobile)await p.route(glb,r=>r.fulfill({status:503,body:''}));
    await p.goto(origen+'/prueba-marco');
    await link('Embarcar desde Valparaíso').click();
    await f.getByRole('heading',{name:'Elige tu cápsula'}).waitFor();
    await p.keyboard.press('Enter');
    assert.equal(new URL(marco().url()).hash,'');
    await f.getByLabel('Entrar sin animación').check();
    await btn(mobile?/Azul/:/Roja/).click();
    const traje=f.locator('canvas[data-paseo="'+(mobile?'cowork':'recepcion')+'"]');
    await traje.waitFor();
    if(mobile){
      await f.locator('canvas[data-modelo=reserva][data-dj-modelo=reserva]').waitFor();
      await p.unroute(glb);
      await reemplazar();
      await traje.waitFor();
      assert.equal(new URL(marco().url()).hash,'');
      await f.locator('canvas[data-modelo=blender][data-dj-modelo=blender]').waitFor();
      await btn('Mezclar').click();
    }else{
      await f.locator('canvas[data-modelo=blender][data-dj-modelo=blender]').waitFor();
      await traje.focus();
      await p.keyboard.down('w');
      await f.locator('canvas[data-cerca=mesa]').waitFor();
      await p.keyboard.up('w');
      const posicion=await traje.getAttribute('data-z');
      await p.keyboard.press('e');
      await btn('Cerrar').click();
      assert.equal(await traje.getAttribute('data-z'),posicion);
      await p.keyboard.press('e');
    }
    await f.getByLabel('Añadir archivos a la lista').setInputFiles([audio('Bahía.wav · '+ 'Sesión orbital de DJ Astroturista · '.repeat(4)+'Vuelta al Pacífico.wav',330),audio('Marea.wav',440),audio('Entrevista.wav',220)]);
    const voz=f.getByLabel('Transición de Entrevista.wav');
    await voz.selectOption('voz');
    assert.equal(await voz.inputValue(),'voz');
    await shot('lista');
    await btn('Mezclar con DJ Astroturista e ir a pista').click();
    const frame=marco();
    await f.locator('canvas[data-baile=true][data-cerca=esclusa]').waitFor();
    await btn('Ir al fundido').waitFor();
    await frame.waitForFunction(()=>window.platos.some(a=>!a.paused && a.currentTime>0));
    const platoInicial=await f.locator('canvas[data-dj-gesto^=plato-]').getAttribute('data-dj-gesto');
    assert.ok(['plato-a','plato-b'].includes(platoInicial));
    assert.ok(await f.locator('.sb-player .astra-dock').evaluate(n=>{
      const r=n.getBoundingClientRect(),b=document.querySelector('.sb-acciones-paseo').getBoundingClientRect();
      return document.querySelectorAll('.sb-player').length===1 && r.top>=b.bottom && r.left>=0 && r.right<=innerWidth+1 && b.bottom<innerHeight;
    }));
    const controlesVisibles=()=>f.locator('.sbo').evaluate(n=>{
      const shell=n.closest('.sb-shell');
      const dentro=selector=>{
        const el=shell.querySelector(selector);
        const r=el.getBoundingClientRect();
        return r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1 &&
          el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      };
      const extras=['.sb-gravedad>div button:last-child','.sbo-mezclar'].filter(sel=>n.querySelector(sel));
      return extras.every(dentro) && shell.scrollWidth<=shell.clientWidth+1 && shell.scrollLeft===0 &&
        ['.sb-palanca','.sb-gravedad>button','.sb-player .astra-dock','.sbo-top a'].every(dentro);
    });
    assert.ok(await controlesVisibles(),'El título largo debe caber sin desplazar el mando');
    if(!mobile){
      for (const w of [1024,844,681,1346]){
        await p.setViewportSize({width:w,height:906});
        await frame.waitForFunction(v=>innerWidth===v,w);
        assert.ok(await controlesVisibles(),'Barra y mandos visibles a '+w+' px');
      }
    }
    await shot('bailando');
    await btn('Ir al fundido').click();
    await frame.waitForFunction(()=>{
      const dj=document.querySelector('canvas[data-dj-gesto=fundido]');
      return dj && Number(dj.dataset.djFader)>0 && Number(dj.dataset.djFader)<1 &&
        window.platos.filter(a=>!a.paused&&a.currentTime>0).length===2;
    });
    await f.locator('.sb-player .astra-dock').filter({hasText:'Fundido'}).waitFor();
    await shot('fundido');
    await f.locator('.sb-player .astra-dock').filter({hasText:'Marea.wav'}).waitFor();
    const siguientePlato=platoInicial==='plato-a'?'plato-b':'plato-a';
    await f.locator(`canvas[data-dj-gesto=${siguientePlato}]`).waitFor();
    assert.equal(await traje.getAttribute('data-baile'),'true');
    await btn('Abrir mi sesión DJ').click();
    await btn('Volver a bailar').click();
    await btn('Ir al relevo').waitFor();
    await frame.evaluate(()=>{
      window.solape=false;
      for(const a of window.platos)a.addEventListener('playing',()=>{
        if(window.platos.filter(x=>!x.paused&&!x.ended).length>1)window.solape=true;
      });
    });
    await btn('Ir al relevo').click();
    if(mobile)await btn('Flotar').tap();
    else {await traje.focus();await p.keyboard.press('g');}
    await f.locator('canvas[data-gravedad="1.00"][data-flotantes="32"][data-flotando=true]').waitFor();
    const subir=btn('Subir flotando');
    const caja=await subir.boundingBox();
    await p.mouse.move(caja.x+caja.width/2,caja.y+caja.height/2);
    await p.mouse.down();
    await frame.waitForFunction(()=>Number(document.querySelector('canvas[data-paseo]').dataset.altura)>.85);
    await p.mouse.up();
    await shot('gravedad');
    if(mobile){
      for(const [w,h] of [[320,568],[844,390],[375,812],[390,844]]){
        await p.setViewportSize({width:w,height:h});
        await frame.waitForFunction(v=>innerWidth===v,w);
        await shot('mando'+w+'-');
        assert.ok(await controlesVisibles(),'Mando accesible en '+w+' × '+h);
      }
    }
    await f.locator('.sb-player .astra-dock').filter({hasText:'Entrevista.wav'}).waitFor();
    await f.locator('canvas[data-dj-gesto=escucha][data-dj-modelo=blender]').waitFor();
    await frame.waitForFunction(()=>window.platos.some(a=>!a.paused&&a.currentTime>.25));
    assert.equal(await frame.evaluate(()=>window.solape),false);
    await btn('Ir al relevo').click();
    await btn('Aterrizar').click();
    await f.locator('canvas[data-gravedad="0.00"][data-flotantes="0"]').waitFor();
    await btn(/^(?:E\s*)?Bailar$/).click();
    await f.locator('.sb-player .astra-dock').filter({hasText:'Bahía.wav'}).waitFor();
    assert.equal(await frame.evaluate(()=>window.solape),false);
    assert.equal(await traje.getAttribute('data-baile'),'true');
    if(mobile){
      await btn('Ver salón').click();
      await btn('Consola').click();
      await btn('Empezar a mezclar').click();
      await btn('Volver a bailar').click();
      await f.locator('canvas[data-baile=true][data-cerca=esclusa]').waitFor();
    }
    await frame.waitForFunction(()=>window.platos.some(a=>!a.paused&&a.currentTime>1));
    await btn('Abrir mi sesión DJ').click();
    await btn('Mezclar a mano').click();
    const manual=f.locator('#cabina-dj');
    await manual.locator('[data-deck=A] input[type=file]').setInputFiles(pistaA);
    await manual.locator('[data-deck=B] input[type=file]').setInputFiles(pistaB);
    await btn('Reproducir tornamesa A').click();
    if(mobile)await btn('Deck B').click();
    await btn('Reproducir tornamesa B').click();
    await f.getByLabel('Crossfader').press('End');
    await frame.waitForFunction(()=>document.querySelectorAll('#cabina-dj audio')[1].currentTime>0);
    await frame.evaluate(()=>{document.querySelectorAll('#cabina-dj audio')[1].currentTime=10;});
    await btn('Editar selección').click();
    for(const nombre of ['Entrevista.wav','Marea.wav']){
      await btn('Quitar '+nombre).click();
    }
    await f.getByRole('button',{name:/Quitar Bahía/}).click();
    await f.getByLabel('Añadir archivos a la lista').setInputFiles([pistaA,pistaB,cierre,entrevista]);
    await btn('Subir Entrevista EST-03.wav').click();
    await f.getByLabel('Transición de Entrevista EST-03.wav').selectOption('voz');
    const antes=await frame.evaluate(()=>{
      const audio=document.querySelectorAll('#cabina-dj audio')[1];
      window.platoCedido=audio;
      window.fuenteCedida=audio.getAttribute('src');
      window.eventosRelevo=[];
      for(const evento of ['pause','seeking','loadstart','emptied','play'])audio.addEventListener(evento,()=>window.eventosRelevo.push(evento));
      return audio.currentTime;
    });
    assert.ok(antes>=10);
    await btn('Dejar los platos al DJ y bailar').click();
    await f.locator('.sb-player .astra-dock').filter({hasText:'Cabina-B.wav'}).waitFor();
    await frame.waitForFunction(t=>window.platoCedido.currentTime>t&&!window.platoCedido.paused,antes);
    assert.ok(await frame.evaluate(()=>window.platoCedido.isConnected &&
      !document.querySelector('#cabina-dj')?.contains(window.platoCedido) &&
      window.platoCedido.getAttribute('src')===window.fuenteCedida));
    assert.deepEqual(await frame.evaluate(()=>window.eventosRelevo),[]);
    await f.locator('canvas[data-baile=true]').waitFor();
    await btn('Abrir mi sesión DJ').click();
    await btn('Reproducir desde Cabina-B.wav').waitFor();
    assert.deepEqual(await f.locator('.sb-set-track>button:first-child span').allTextContents(),
      ['Cabina-B.wav','Cabina-A.wav','Entrevista EST-03.wav','Cierre EST-03.wav']);
    await btn('Subir Cabina-A.wav').click();
    await btn('Subir Cabina-B.wav').click();
    await btn('Quitar Cabina-B.wav').click();
    await btn('Aplicar selección e ir a pista').click();
    await btn('Terminar esta pista').scrollIntoViewIfNeeded();
    assert.ok(await btn('Saltar ahora').evaluate(n=>{
      const r=n.getBoundingClientRect();
      return n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }));
    await shot('decidir-relevo');
    await btn('Terminar esta pista').click();
    await f.locator('.sb-player .astra-dock').filter({hasText:'Cabina-B.wav'}).waitFor();
    assert.ok(await frame.evaluate(t=>window.platoCedido.currentTime>=t,antes));
    await f.locator('canvas[data-baile=true]').waitFor();
    assert.equal(new URL(frame.url()).hash,'');
    await btn('Pausar').click();
    await f.locator('canvas[data-dj-gesto=espera]').waitFor();
    await link('Volver al observatorio').click();
    await link('Volver a Orbital Radio').click();
    await link('Embarcar desde Valparaíso').waitFor();
    await reemplazar();
    await link('Embarcar desde Valparaíso').waitFor();
    assert.equal(await traje.count(),0);
    assert.deepEqual(errores,[]);
    assert.deepEqual(post,[]);
    await p.close();
  }
});
