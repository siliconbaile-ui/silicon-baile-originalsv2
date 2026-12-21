import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {join} from 'node:path';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {crearWav} from '../src/lib/orbital-wav.js';

const origen='http://127.0.0.1:8798';
const crearAudio=hz=>{
  const pcm=new Int16Array(60*16000);
  for(let i=0;i<pcm.length;i++)pcm[i]=3300*Math.sin(i*hz*Math.PI/8000);
  return Buffer.from(crearWav(new Uint8Array(pcm.buffer)));
};

test('EST-05 · los platos reales y la salida Web Audio sobreviven al relevo A/B/centro', {timeout:240000},async t=>{
  const canal=process.env.DJ_BROWSER_CHANNEL||'msedge';
  const browser=await chromium.launch({...(canal==='chromium'?{}:{channel:canal}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const carpeta=await mkdtemp(join(tmpdir(),'silicon-est05-'));
  t.after(()=>rm(carpeta,{recursive:true,force:true}));
  const nombres=['Cabina-A.wav','Cabina-B.wav','Entrevista EST-05.wav','Cierre EST-05.wav'];
  const archivos=await Promise.all(nombres.map(async(nombre,i)=>{
    const ruta=join(carpeta,nombre);
    await writeFile(ruta,crearAudio([330,440,220,550][i]));
    return ruta;
  }));
  for(const width of [390,1440]){
    const mobile=width===390;
    const p=await browser.newPage({viewport:{width,height:mobile?844:900},reducedMotion:'reduce',hasTouch:mobile,colorScheme:'dark'});
    p.setDefaultTimeout(30000);
    const errores=[],post=[];
    p.on('pageerror',e=>errores.push(e.message));
    await p.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origen||/analytics|app-logs/.test(url.pathname))return route.abort();
      if(url.pathname==='/qa-relevo-meter.js')return route.fulfill({contentType:'application/javascript',body:`
        class Medidor extends AudioWorkletProcessor {
          process(inputs){
            const canal=inputs[0]?.[0];
            const n=canal?.length||128;
            const rms=canal?Math.sqrt(canal.reduce((s,x)=>s+x*x,0)/n):0;
            this.port.postMessage({rms,tiempo:currentTime,ms:n/sampleRate*1000});
            return true; // La salida permanece a cero.
          }
        }
        registerProcessor('qa-relevo-meter',Medidor);
      `});
      if(route.request().method()!=='GET')post.push(url.pathname);
      return route.continue();
    });
    // Capturar la suma postganancia en el hilo de audio. El medidor entrega
    // solamente silencio al destino: no duplica el audio ni su volumen.
    await p.addInitScript(()=>{
      window.qaGanancias=[];
      const crear=AudioContext.prototype.createGain;
      AudioContext.prototype.createGain=function(){
        const gain=crear.call(this);
        window.qaGanancias.push(gain);
        return gain;
      };
    });
    const btn=name=>p.getByRole('button',{name,exact:typeof name==='string'});
    const shot=nombre=>process.env.DJ_FOTOS&&p.screenshot({path:join(process.env.DJ_FOTOS,nombre+'-'+width+'.png')});
    await p.goto(origen+'/orbital-radio');
    await p.getByRole('link',{name:'Embarcar desde Valparaíso',exact:true}).click();
    await p.getByLabel('Entrar sin animación').check();
    await btn(/Azul/).click();
    await p.locator('canvas[data-paseo]').waitFor();
    await btn('Mezclar').click();
    await btn('Mezclar a mano').click();
    for(const [mezcla,indice,etiqueta] of [[-1,0,'A'],[1,1,'B'],[0,0,'centro']]){
      const manual=p.locator('#cabina-dj');
      await manual.locator('[data-deck=A] input[type=file]').setInputFiles(archivos[0]);
      await manual.locator('[data-deck=B] input[type=file]').setInputFiles(archivos[1]);
      if(mobile)await btn('Deck A').click();
      await btn('Reproducir tornamesa A').click();
      if(mobile)await btn('Deck B').click();
      await btn('Reproducir tornamesa B').click();
      const fader=p.getByLabel('Crossfader');
      await fader.fill(String(mezcla));
      await p.waitForFunction(()=>[...document.querySelectorAll('#cabina-dj audio')].every(a=>!a.paused&&!a.seeking&&a.readyState>=3&&a.currentTime>.4));
      // El primer caso prepara y ordena la selección privada de cuatro pistas.
      if(mezcla===-1){
        await btn('Editar selección').click();
        await p.getByLabel('Añadir archivos a la lista').setInputFiles([archivos[0],archivos[1],archivos[3],archivos[2]]);
        await btn('Subir Entrevista EST-05.wav').click();
        await p.getByLabel('Transición de Entrevista EST-05.wav').selectOption('voz');
        await btn('Ocultar selección').click();
      }
      const antes=await p.evaluate(async i=>{
        const [a,b]=document.querySelectorAll('#cabina-dj audio');
        const ganancias=window.qaGanancias.slice(-2);
        const ctx=ganancias[0].context;
        if(ctx!==ganancias[1].context)throw Error('Los platos no comparten el contexto manual');
        await ctx.audioWorklet.addModule('/qa-relevo-meter.js');
        const monitor=new AudioWorkletNode(ctx,'qa-relevo-meter',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1});
        for(const g of ganancias)g.connect(monitor);
        monitor.connect(ctx.destination);
        const actual=[a,b][i];
        const qa=window.qaRelevo={actual,otro:[a,b][1-i],src:actual.getAttribute('src'),eventos:[],muestras:[],ganancias,ctx,monitor};
        for(const evento of ['pause','seeking','loadstart','emptied','play'])actual.addEventListener(evento,()=>qa.eventos.push(evento));
        monitor.port.onmessage=e=>qa.muestras.push(e.data);
        await new Promise(ok=>setTimeout(ok,250));
        return actual.currentTime;
      },indice);
      await shot('manual-'+etiqueta);
      const ceder=btn('Dejar los platos al DJ y bailar');
      await ceder.evaluate(n=>n.addEventListener('click',()=>{
        const qa=window.qaRelevo;
        qa.inicio=qa.ctx.currentTime;
        qa.posicionInicial=qa.actual.currentTime;
      },{capture:true,once:true}));
      await ceder.click();
      await p.locator('.sb-player .astra-dock').filter({hasText:nombres[indice]}).waitFor();
      await p.waitForFunction(()=>{
        const qa=window.qaRelevo;
        return qa.actual.currentTime>=qa.posicionInicial+.65&&qa.ctx.currentTime>=qa.inicio+.75&&qa.otro.paused;
      });
      const resultado=await p.evaluate(tiempo=>{
        const {actual,otro,src,eventos,muestras,ganancias,ctx,monitor,inicio,posicionInicial}=window.qaRelevo;
        for(const g of ganancias)g.disconnect(monitor);
        monitor.disconnect();
        monitor.port.close();
        const base=muestras.filter(x=>x.tiempo>=inicio-.18&&x.tiempo<inicio).map(x=>x.rms).sort((a,b)=>a-b);
        const referencia=base[Math.floor(base.length/2)];
        const despues=muestras.filter(x=>x.tiempo>=inicio&&x.tiempo<inicio+.65);
        const final=despues.filter(x=>x.tiempo>=inicio+.45).map(x=>x.rms);
        let silencio=0,maxSilencio=0;
        for(const x of despues){silencio=x.rms<referencia*.25?silencio+x.ms:0;maxSilencio=Math.max(maxSilencio,silencio);}
        return {mismo:actual.isConnected&&!document.querySelector('#cabina-dj')?.contains(actual)&&actual.getAttribute('src')===src,
          pausado:actual.paused,otroPausado:otro.paused,contexto:ctx.state,eventos,referencia,
          minimo:Math.min(...despues.map(x=>x.rms)),maximo:Math.max(...despues.map(x=>x.rms)),
          final:final.reduce((s,x)=>s+x,0)/final.length,maxSilencio,
          muestras:despues.length,posicion:actual.currentTime,desde:posicionInicial,antes:tiempo};
      },antes);
      console.log(JSON.stringify({width,etiqueta,...resultado}));
      assert.equal(resultado.mismo,true);
      assert.equal(resultado.pausado,false);
      assert.equal(resultado.otroPausado,true);
      assert.equal(resultado.contexto,'running');
      assert.deepEqual(resultado.eventos,[]);
      assert.ok(resultado.referencia>.005,'La salida debe contener señal antes del relevo');
      assert.ok(resultado.muestras>=100,'Debe haber bloques Web Audio posteriores');
      assert.ok(resultado.maxSilencio<=8,'No debe haber silencio sostenido en los bloques medidos');
      assert.ok(resultado.maximo<resultado.referencia*1.5,'No debe haber un pico de nivel');
      assert.ok(Math.abs(resultado.final/resultado.referencia-1)<.22,'El nivel final debe mantenerse cerca del inicial');
      await p.locator('canvas[data-baile=true]').waitFor();
      await shot('baile-'+etiqueta);
      await btn('Abrir mi sesión DJ').click();
      await btn('Reproducir desde '+nombres[indice]).waitFor();
      const orden=await p.locator('.sb-set-track>button:first-child span').allTextContents();
      assert.deepEqual(orden,indice===0?nombres:[nombres[1],nombres[0],nombres[2],nombres[3]]);
      assert.ok(await p.evaluate(()=>!window.qaRelevo.actual.paused));
      if(mezcla!==0)await btn('Mezclar a mano').click();
    }
    await btn('Detener sesión').click();
    assert.ok(await p.evaluate(()=>window.qaRelevo.actual.paused&&window.qaRelevo.otro.paused));
    assert.deepEqual(errores,[]);
    assert.deepEqual(post,[]);
    await p.close();
  }
});
