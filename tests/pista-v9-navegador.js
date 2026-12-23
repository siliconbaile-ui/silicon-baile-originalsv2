import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {join} from 'node:path';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {crearWav} from '../src/lib/orbital-wav.js';

const origen='http://127.0.0.1:8798';
const audio=(name,hz,segundos=90)=>{
  const pcm=new Int16Array(segundos*16000);
  for(let i=0;i<pcm.length;i++)pcm[i]=820*Math.sin(i*hz*Math.PI/8000);
  return {name,mimeType:'audio/wav',buffer:Buffer.from(crearWav(new Uint8Array(pcm.buffer)))};
};

test('NAV-09 y DJ-09 · reemplazo de marco, mezcla, baile y retorno explícito', {timeout:600000}, async t=>{
  const canal=process.env.DJ_BROWSER_CHANNEL||'msedge';
  const browser=await chromium.launch({...(canal==='chromium'?{}:{channel:canal}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const carpeta=await mkdtemp(join(tmpdir(),'silicon-relevo-'));
  t.after(()=>rm(carpeta,{recursive:true,force:true}));
  const [pistaA,pistaB,entrevista,cierre]=await Promise.all([
    audio('Cabina-A.wav',330),audio('Cabina-B.wav',440),audio('Entrevista EST-03.wav',220,18),audio('Cierre EST-03.wav',550),
  ].map(async ({name,buffer})=>{
    const ruta=join(carpeta,name);
    await writeFile(ruta,buffer);
    return ruta;
  }));
  const anchuras=process.env.DJ_TEST_WIDTH?[Number(process.env.DJ_TEST_WIDTH)]:[390,1440];
  assert.ok(anchuras.every(w=>[390,1440].includes(w)));
  for(const width of anchuras){
    const mobile=width===390;
    // El sandbox usa WebGL por software. Mantener el viewport CSS y permitir
    // bajar solamente la resolución del lienzo en el ensayo de escritorio.
    const escala=Number(process.env.DJ_TEST_DPR||1);
    const p=await browser.newPage({viewport:{width,height:mobile?844:900},deviceScaleFactor:escala,reducedMotion:mobile||process.env.DJ_TEST_REDUCED==='1'?'reduce':'no-preference',hasTouch:mobile,colorScheme:'dark'});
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
      window.qaFuentes=new Map();
      window.qaVoces=[];
      window.qaSolapes=[];
      const crearUrl=URL.createObjectURL.bind(URL);
      URL.createObjectURL=obj=>{
        const url=crearUrl(obj);
        if(obj instanceof File)window.qaFuentes.set(url,obj.name);
        return url;
      };
      const nombre=a=>window.qaFuentes.get(a.getAttribute('src'))||'';
      const esVoz=a=>nombre(a).startsWith('Entrevista');
      const medir=a=>{
        a.addEventListener('playing',()=>{
          const otros=window.platos.filter(b=>b!==a&&!b.paused&&!b.ended);
          if(otros.some(b=>esVoz(a)||esVoz(b)))window.qaSolapes.push([nombre(a),...otros.map(nombre)]);
        });
        a.addEventListener('ended',()=>{
          if(!esVoz(a))return;
          const rangos=Array.from({length:a.played.length},(_,i)=>[a.played.start(i),a.played.end(i)]);
          window.qaVoces.push({nombre:nombre(a),duracion:a.duration,rangos});
        });
      };
      const AudioBase=window.Audio;
      window.Audio=class extends AudioBase{constructor(...args){super(...args);window.platos.push(this);medir(this);}};
      // Los platos manuales se crean con createElement y pueden pasar al motor.
      const crear=document.createElement.bind(document);
      document.createElement=function(tag,...args){
        const el=crear(tag,...args);
        if(String(tag).toLowerCase()==='audio'){window.platos.push(el);medir(el);}
        return el;
      };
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
      const inicio=Number(await traje.getAttribute('data-z'));
      assert.ok(inicio>10);
      await p.keyboard.down('w');
      try{
        // El reloj de movimiento tiene pasos acotados para no atravesar
        // colisiones. No exigir que un render por software avance en tiempo real.
        await marco().waitForFunction(z=>Number(document.querySelector('canvas[data-paseo]')?.dataset.z)<z-.15,inicio,{timeout:25000});
        await f.locator('canvas[data-cerca=mesa]').waitFor({timeout:100000});
      }catch(error){
        console.log('EST-06 diagnóstico paseo',await traje.evaluate(n=>({datos:{...n.dataset},foco:document.activeElement===n,oculto:document.hidden})));
        await shot('paseo-error');
        throw error;
      }finally{await p.keyboard.up('w');}
      console.log('EST-06',width,'paseo desde recepción',inicio,await traje.getAttribute('data-z'));
      const posicion=await traje.getAttribute('data-z');
      await p.keyboard.press('e');
      await btn('Cerrar').click();
      assert.equal(await traje.getAttribute('data-z'),posicion);
      await p.keyboard.press('e');
    }
    await f.getByLabel('Añadir archivos a la lista').setInputFiles([audio('Bahía.wav · '+ 'Sesión orbital de DJ Astroturista · '.repeat(4)+'Vuelta al Pacífico.wav',330),audio('Marea.wav',440),audio('Entrevista.wav',220,23)]);
    const voz=f.getByLabel('Transición de Entrevista.wav');
    await voz.selectOption('voz');
    assert.equal(await voz.inputValue(),'voz');
    await shot('lista');
    await btn('Mezclar con DJ Astroturista e ir a pista').click();
    const frame=marco();
    const dock=f.locator('.sb-player .astra-dock');
    const play=f.locator('.sb-player').getByRole('button',{name:'Reproducir',exact:true});
    const pause=f.locator('.sb-player').getByRole('button',{name:'Pausar',exact:true});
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
      await pause.click();
      await dock.filter({hasText:'En pausa'}).waitFor();
      for (const w of [1024,844,681,1346]){
        await p.setViewportSize({width:w,height:906});
        await frame.waitForFunction(v=>innerWidth===v,w);
        assert.ok(await controlesVisibles(),'Barra y mandos visibles a '+w+' px');
      }
      assert.ok((await dock.innerText()).includes('Bahía.wav'));
      // Capturar antes de reanudar: el render por software puede consumir
      // incluso una pista larga mientras la captura está en curso.
      await shot('bailando');
      await play.click();
    }else await shot('bailando');
    console.log('EST-06',width,'geometría inicial');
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
    // Las capturas WebGL y rotaciones pueden tardar más que una pista corta.
    // Pausar deliberadamente para probar el mando sin perder la ventana musical.
    await pause.click();
    await dock.filter({hasText:'En pausa'}).waitFor();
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
    assert.ok((await dock.innerText()).includes('Marea.wav'));
    assert.ok(await frame.evaluate(()=>window.platos.every(a=>a.paused||a.ended)));
    await play.click();
    await btn('Ir al relevo').click();
    await dock.filter({hasText:'Entrevista.wav'}).waitFor();
    await f.locator('canvas[data-dj-gesto=escucha][data-dj-modelo=blender]').waitFor();
    await frame.waitForFunction(()=>window.platos.some(a=>!a.paused&&a.currentTime>.25&&window.qaFuentes.get(a.getAttribute('src'))==='Entrevista.wav'));
    // No avanzar la voz: esperar su evento ended y comprobar el intervalo real.
    await frame.waitForFunction(()=>window.qaVoces.some(v=>v.nombre==='Entrevista.wav'),{},{timeout:45000});
    const pruebaVoz=await frame.evaluate(()=>({voz:window.qaVoces.find(v=>v.nombre==='Entrevista.wav'),solapes:window.qaSolapes}));
    assert.deepEqual(pruebaVoz.solapes,[]);
    assert.equal(pruebaVoz.voz.rangos.length,1);
    assert.ok(pruebaVoz.voz.rangos[0][0]<.15 && pruebaVoz.voz.rangos[0][1]>=pruebaVoz.voz.duracion-.15);
    console.log('EST-06',width,'voz completa',JSON.stringify(pruebaVoz.voz));
    await btn('Aterrizar').click();
    await f.locator('canvas[data-gravedad="0.00"][data-flotantes="0"]').waitFor();
    await btn(/^(?:E\s*)?Bailar$/).click();
    await f.locator('.sb-player .astra-dock').filter({hasText:'Bahía.wav'}).waitFor();
    assert.deepEqual(await frame.evaluate(()=>window.qaSolapes),[]);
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
    if(mobile)await btn('Deck A').click();
    await btn('Reproducir tornamesa A').click();
    if(mobile)await btn('Deck B').click();
    await btn('Reproducir tornamesa B').click();
    await f.getByLabel('Crossfader').press('End');
    await frame.waitForFunction(()=>document.querySelectorAll('#cabina-dj audio')[1].currentTime>0);
    await frame.evaluate(()=>{document.querySelectorAll('#cabina-dj audio')[1].currentTime=10;});
    await frame.waitForFunction(()=>{const a=document.querySelectorAll('#cabina-dj audio')[1];return !a.seeking&&a.readyState>=3&&a.currentTime>=10;});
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
    await btn('Cancelar').click();
    await btn('Aplicar selección e ir a pista').waitFor();
    assert.ok(await frame.evaluate(t=>window.platoCedido.currentTime>=t&&!window.platoCedido.paused,antes));
    await btn('Aplicar selección e ir a pista').click();
    await btn('Terminar esta pista').click();
    await f.locator('.sb-player .astra-dock').filter({hasText:'Cabina-B.wav'}).waitFor();
    assert.ok(await frame.evaluate(t=>window.platoCedido.currentTime>=t,antes));
    await f.locator('canvas[data-baile=true]').waitFor();
    assert.equal(new URL(frame.url()).hash,'');
    // Terminar conserva el plato retirado hasta su fin y luego aplica el orden.
    const seek=f.getByLabel('Posición de reproducción',{exact:true});
    await seek.fill('85');
    await dock.filter({hasText:'Cabina-A.wav'}).waitFor();
    await btn('Abrir mi sesión DJ').click();
    await btn('Quitar Cabina-A.wav').click();
    await btn('Aplicar selección e ir a pista').click();
    await btn('Saltar ahora').click();
    await dock.filter({hasText:'Entrevista EST-03.wav'}).waitFor();
    await frame.waitForFunction(()=>window.qaVoces.some(v=>v.nombre==='Entrevista EST-03.wav'),{},{timeout:45000});
    const vozEditada=await frame.evaluate(()=>window.qaVoces.find(v=>v.nombre==='Entrevista EST-03.wav'));
    assert.equal(vozEditada.rangos.length,1);
    assert.ok(vozEditada.rangos[0][0]<.15&&vozEditada.rangos[0][1]>=vozEditada.duracion-.15);
    await dock.filter({hasText:'Cierre EST-03.wav'}).waitFor();
    await btn('Abrir mi sesión DJ').click();
    await btn('Quitar Entrevista EST-03.wav').click();
    await btn('Quitar Cierre EST-03.wav').click();
    await btn('Aplicar selección e ir a pista').click();
    await btn('Terminar esta pista').click();
    await seek.fill('87');
    await dock.filter({hasText:'Fin de la lista'}).waitFor();
    assert.ok(await frame.evaluate(()=>window.platos.every(a=>a.paused||a.ended)));
    assert.deepEqual(await frame.evaluate(()=>window.qaSolapes),[]);
    console.log('EST-06',width,'Cancelar/Terminar/Saltar/última pista y segunda voz',JSON.stringify(vozEditada));
    await f.locator('canvas[data-dj-gesto=espera]').waitFor();
    await link('Volver al observatorio').click();
    await link('Volver a Orbital Radio').click();
    await link('Embarcar desde Valparaíso').waitFor();
    await reemplazar();
    await link('Embarcar desde Valparaíso').waitFor();
    assert.equal(await traje.count(),0);
    assert.deepEqual(errores,[]);
    assert.deepEqual(post,[]);
    console.log('EST-06',width,'recorrido completo sin errores ni POST');
    await p.close();
  }
});
