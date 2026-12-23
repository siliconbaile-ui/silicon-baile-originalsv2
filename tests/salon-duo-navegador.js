import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { fromJSON } from 'seroval';
import { resolverRpc } from './fixtures/rpc-local.js';
import { abrirFixture, cuentasStartupFixture } from './fixtures/base44-local.js';
import { VERSION_ACTA_DUO, VERSION_CONSENTIMIENTO_ACTA } from '../src/lib/acta-consentimiento.js';
import { VERSION_CONSENTIMIENTO_LLAMADA } from '../src/lib/agente-consentimiento.js';
import { VERSION_DUO } from '../src/lib/salon-voz.js';
import { crearWav } from '../src/lib/orbital-wav.js';

test('SB-S4-04 · dúo simulado, un solo permiso, subtítulos sin duplicados e interrupción', {timeout:240000},async t=>{
  const origen='http://127.0.0.1:8796';
  const url='wss://duo.invalid/privada';
  const fixture=await abrirFixture({salon:true});
  t.after(fixture.close);
  const navegadorCanal=process.env.DJ_BROWSER_CHANNEL||'msedge';
  const b=await chromium.launch({...(navegadorCanal==='chromium'?{}:{channel:navegadorCanal}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>b.close());
  const width=Number(process.env.DJ_TEST_WIDTH||390);
  const p=await b.newPage({viewport:{width,height:width===390?844:900},deviceScaleFactor:width===390?1:.5,reducedMotion:'reduce',hasTouch:width===390,serviceWorkers:'block'});
  p.setDefaultTimeout(24000);
  const rpc=await resolverRpc('actaLlamada','sesionSalon','cerrarAgente','iniciarAgente','estadoVozPruebaLya');
  const acciones=[],errores=[],individuales=[],actas=[],contextos=[];
  const lya='wss://lya.invalid/cabina';
  let canal, cierres=0, conexiones=0;
  let rechazarSiguiente=false;
  const tramasMicro=[];
  let diagnostico={estado:'vinculo',ajustes:['ELEVENLABS_GRANT_WORKSPACE_ID','SB_DUO_AGENT_ID','SB_DUO_VERSION_ID','SB_DUO_VERSION_AUTORIZADA']};
  p.on('pageerror',e=>errores.push(e.message));
  await p.addInitScript(()=>{
    localStorage.setItem('base44_access_token','qa-local-emisor');
    window.pistas=[];
    window.qaPlatos=[];
    const AudioBase=window.Audio;
    window.Audio=class extends AudioBase{constructor(...args){super(...args);window.qaPlatos.push(this);}};
    navigator.mediaDevices.getUserMedia=async()=>{
      const ctx=new AudioContext();
      const destino=ctx.createMediaStreamDestination();
      const oscilador=ctx.createOscillator();
      const volumen=ctx.createGain();volumen.gain.value=.08;
      oscilador.connect(volumen).connect(destino);
      oscilador.frequency.value=330;oscilador.start();
      await ctx.resume();
      const s=destino.stream;
      window.pistas.push(s.getAudioTracks()[0]);
      return s;
    };
  });
  const pistas=()=>p.evaluate(()=>window.pistas.map(x=>x.readyState));
  await p.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin!==origen)return r.abort();
    if(u.pathname.endsWith('/entities/User/me'))return r.fulfill({json:{...cuentasStartupFixture.emisor,role:'admin'}});
    if(u.pathname===rpc.estadoVozPruebaLya)return r.fulfill({json:{result:{enPruebas:true,configurada:true,vozHabitual:false,perfil:{listo:true}}}});
    if(u.pathname===rpc.actaLlamada){
      actas.push(fromJSON(req.postDataJSON()).data);
      return r.fulfill({json:{result:{acta:'# Acta sintética',tareas:[]}}});
    }
    if(u.pathname===rpc.iniciarAgente){
      individuales.push(fromJSON(req.postDataJSON()).data);
      return r.fulfill({json:{result:(individuales.length===1||rechazarSiguiente)?{disponible:false,motivo:'Ensayo sin autorización.'}:
        {disponible:true,signed_url:lya,variables:{},herramientas:true}}});
    }
    if(req.method()==='POST'){
      if(u.pathname.includes('/analytics/') || u.pathname.includes('/app-logs/'))return r.fulfill({status:204});
      if(u.pathname===rpc.sesionSalon){
        const llamada=fromJSON(req.postDataJSON()).data;
        acciones.push(llamada);
        return r.fulfill({json:{result:llamada.accion==='comprobar'?diagnostico:{disponible:true,signed_url:url,variables:{},voz:'duo'}}});
      }
      if(u.pathname===rpc.cerrarAgente){cierres++;return r.fulfill({json:{result:{ok:true}}});}
      errores.push(u.pathname);
      return r.abort();
    }
    return r.continue({headers:{...req.headers(),'Base44-App-Id':'fixture-sdd-local','Base44-Api-Url':fixture.origin,
      'Base44-Service-Authorization':'Bearer fixture-local','X-Data-Env':'dev'}});
  });
  await p.routeWebSocket(/.*/,ws=>{
    if(ws.url()!==url && ws.url()!==lya){errores.push('Conexión externa');return ws.close();}
    conexiones++;
    assert.equal(ws.url(),conexiones===1?url:lya);
    ws.onMessage(raw=>{
      const mensaje=JSON.parse(raw);
      if(mensaje.user_audio_chunk)tramasMicro.push(Buffer.from(mensaje.user_audio_chunk,'base64').some(byte=>byte!==0));
      if(mensaje.type==='contextual_update')contextos.push({url:ws.url(),texto:mensaje.text});
      if(mensaje.type!=='conversation_initiation_client_data')return;
      canal=ws;
      ws.send(JSON.stringify({type:'conversation_initiation_metadata',
        conversation_initiation_metadata_event:{conversation_id:'conv_est07_'+conexiones}}));
      for(let i=0;i<2;i++)ws.send(JSON.stringify({type:'agent_response',
        agent_response_event:{agent_response:'Entramos al estudio de prueba.',event_id:1}}));
    });
  });
  const btn=name=>p.getByRole('button',{name,exact:true});
  await p.goto(origen+'/orbital-radio');
  const wav=(name,hz)=>{
    const pcm=new Int16Array(120*16000);
    for(let i=0;i<pcm.length;i++)pcm[i]=2200*Math.sin(i*hz*Math.PI/8000);
    return {name,mimeType:'audio/wav',buffer:Buffer.from(crearWav(new Uint8Array(pcm.buffer)))};
  };
  // EST-07: entregar una mezcla privada al transporte persistente antes de la llamada.
  await p.getByRole('link',{name:'Embarcar desde Valparaíso',exact:true}).click();
  await p.getByLabel('Entrar sin animación').check();
  await p.getByRole('button',{name:/Azul/}).click();
  await p.locator('canvas[data-paseo]').waitFor();
  await btn('Mezclar').click();
  await p.getByLabel('Añadir archivos a la lista').setInputFiles([wav('Música EST-07.wav',330),wav('Siguiente EST-07.wav',440)]);
  await btn('Mezclar con DJ Astroturista e ir a pista').click();
  await p.waitForFunction(()=>window.qaPlatos.some(a=>!a.paused&&a.currentTime>.5));
  await p.evaluate(()=>{
    window.qaActivo=window.qaPlatos.find(a=>!a.paused&&a.currentTime>.5);
    window.qaFuente=window.qaActivo.src;
  });
  const posicion=()=>p.evaluate(()=>({tiempo:window.qaActivo.currentTime,pausado:window.qaActivo.paused,mismo:window.qaActivo.src===window.qaFuente}));
  const play=p.locator('.sb-player .sb-transport').getByRole('button',{name:'Reproducir',exact:true});
  const pause=p.locator('.sb-player .sb-transport').getByRole('button',{name:'Pausar',exact:true});
  await p.getByRole('link',{name:'Volver al observatorio',exact:true}).click();
  await p.getByRole('link',{name:'Volver a Orbital Radio',exact:true}).click();
  await p.getByRole('link',{name:'Hablar con Lya y Alfi',exact:true}).click();
  await p.getByText('Ajustes por revisar en Base44 (4)',{exact:true}).click();
  for(const nombre of diagnostico.ajustes) await p.getByText(nombre,{exact:true}).waitFor();
  assert.equal(await btn('Llamar al dúo').count(),0);
  assert.deepEqual(await pistas(),[]);
  assert.equal(conexiones,0);
  assert.equal(await p.locator('.sbo a[href*="agent-connect"]').count(),0);
  assert.deepEqual(individuales,[]);
  diagnostico={estado:'listo'};
  await btn('Comprobar dúo sin llamar').click();
  const aceptar=p.getByRole('checkbox',{name:/Autorizo enviar mi voz/});
  await aceptar.waitFor();
  assert.equal(await btn('Llamar al dúo').isDisabled(),true);
  assert.deepEqual(await pistas(),[]);
  await aceptar.check();
  await btn('Llamar al dúo').click();
  const sala=p.locator('.sbo[data-lugar=puente]');
  await sala.locator('.sbo-caption').getByText('Lya y Alfi').waitFor();
  assert.deepEqual(await pistas(),['live']);
  assert.deepEqual(acciones,[{accion:'comprobar'},{accion:'comprobar'},{accion:'llamar',aceptado:true,version:VERSION_DUO}]);
  assert.equal(conexiones,1);
  const pausaVoz=await posicion();
  assert.ok(pausaVoz.pausado&&pausaVoz.mismo,'La voz debe pausar el mismo plato');
  assert.equal(await play.isDisabled(),true,'EST-07: el transporte no puede reanudarse durante una llamada');
  assert.equal(await p.locator('.sb-transport').getByRole('button',{name:'Pista siguiente'}).isDisabled(),true);
  await play.evaluate(n=>n.click());
  assert.deepEqual(await posicion(),pausaVoz);
  assert.equal(await p.locator('.sb-call-dock').isVisible(),false);
  await btn('Subtítulos').click();
  assert.equal(await p.locator('.sb-subtitulos p').count(),1);
  await btn('Cerrar').click();
  assert.equal(contextos.length,1);
  assert.equal(contextos[0].url,url);
  assert.match(contextos[0].texto,/Alfi es el DJ Astroturista.*masculino/);
  for(let i=0;i<2;i++)canal.send(JSON.stringify({type:'agent_response',
    agent_response_event:{agent_response:'<alfi>Soy Alfi. Estoy listo para mezclar.</alfi>',event_id:2}}));
  await sala.locator('.sbo-caption b').getByText('Alfi',{exact:true}).waitFor();
  assert.doesNotMatch(await sala.locator('.sbo-caption').innerText(),/<alfi>|Lya/);
  canal.send(JSON.stringify({type:'audio',audio_event:{event_id:2,audio_base_64:Buffer.alloc(64000).toString('base64')}}));
  await sala.getByText(/Hablando/).waitFor();
  canal.send(JSON.stringify({type:'interruption'}));
  await sala.getByText(/En llamada/).waitFor();
  canal.send(JSON.stringify({type:'user_transcript',user_transcription_event:{user_transcript:'Mi frase privada'}}));
  await sala.locator('.sbo-caption').getByText('Tú').waitFor();
  // El origen de micrófono es un oscilador local, no un dispositivo físico.
  for(let i=0;i<50&&!tramasMicro.some(Boolean);i++)await new Promise(ok=>setTimeout(ok,100));
  assert.ok(tramasMicro.some(Boolean),'Debe llegar PCM no nulo del micrófono sintético');
  await sala.getByRole('button',{name:'Silenciar',exact:true}).click();
  await sala.getByText(/Micrófono silenciado/).waitFor();
  assert.equal(await p.evaluate(()=>window.pistas[0].enabled),false);
  // Puede quedar una trama en vuelo. A partir de varias tramas nuevas, todas
  // las muestras deben ser cero, no solo el indicador visual.
  const desdeSilencio=tramasMicro.length;
  for(let i=0;i<50&&tramasMicro.length<desdeSilencio+5;i++)await new Promise(ok=>setTimeout(ok,100));
  assert.ok(tramasMicro.length>=desdeSilencio+5);
  assert.ok(tramasMicro.slice(desdeSilencio+2).every(x=>!x));
  await sala.getByRole('button',{name:'Activar micrófono',exact:true}).click();
  assert.equal(await p.evaluate(()=>window.pistas[0].enabled),true);
  const desdeActivo=tramasMicro.length;
  for(let i=0;i<50&&!tramasMicro.slice(desdeActivo).some(Boolean);i++)await new Promise(ok=>setTimeout(ok,100));
  assert.ok(tramasMicro.slice(desdeActivo).some(Boolean));
  await btn('Colgar').click();
  await btn('Hablar con Lya y Alfi').waitFor();
  assert.deepEqual(await pistas(),['ended']);
  assert.equal(cierres,1);
  await p.waitForFunction(t=>!window.qaActivo.paused&&window.qaActivo.currentTime>t,pausaVoz.tiempo);
  assert.ok((await posicion()).mismo);
  console.log('EST-07',width,'mismo plato recuperado tras colgar');
  await btn('Transcripción y acta').click();
  await p.getByText(/Última llamada con Lya y Alfi/).waitFor();
  const guardarDuo=btn('Generar y guardar acta');
  assert.equal(await guardarDuo.isDisabled(),true);
  assert.deepEqual(actas,[]);
  await p.getByRole('checkbox',{name:/Autorizo el envío/}).check();
  await guardarDuo.click();
  await btn('Descargar acta').waitFor();
  await btn('Cerrar').click();
  await btn('Transcripción y acta').click();
  await btn('Descargar acta').waitFor();
  await btn('Cerrar').click();
  assert.equal(actas.length,1);
  const doble=actas.shift();
  assert.equal(doble.duo,true);
  assert.deepEqual(doble.consentimiento,{aceptado:true,version:VERSION_ACTA_DUO});
  assert.equal(doble.mensajes.filter(m=>m.texto.includes('Estoy listo para mezclar')).length,1);
  assert.equal(doble.mensajes.at(-1).texto,'Mi frase privada');
  assert.equal(await sala.locator('.sbo-caption').count(),0);
  assert.deepEqual(individuales,[]);
  // Si el usuario pausa, ni el rechazo ni una llamada individual deben arrancar la música.
  await pause.click();
  const pausaManual=await posicion();
  assert.ok(pausaManual.pausado);

  // SB-S4-05 · Alfi no está autorizado. Solo la elección expresa inicia a Lya.
  diagnostico={estado:'vinculo',ajustes:['ELEVENLABS_GRANT_WORKSPACE_ID']};
  const original=p.url();
  const lienzo=await p.locator('.sbo-lienzo').elementHandle();
  await btn('Mapa 2D').click();
  await p.getByRole('button',{name:/04 Conectar/}).click();
  const hablar=btn('Aceptar y hablar con Lya de prueba');
  await hablar.waitFor();
  assert.deepEqual(individuales,[]);
  await hablar.click();
  await p.getByText('Ensayo sin autorización.',{exact:true}).waitFor();
  assert.deepEqual(await pistas(),['ended']);
  assert.equal(conexiones,1);
  await btn('Cerrar').click();
  await btn('Volver a 3D').click();
  await btn('Cambiar plano a Lya').click();
  const primerPlano=p.locator('.sbo[data-lugar=puente][data-plano="1"]');
  await primerPlano.waitFor();
  await btn('Hablar con Lya y Alfi').click();
  await hablar.click();
  await primerPlano.locator('.sbo-caption b').getByText('Lya',{exact:true}).waitFor();
  assert.equal(contextos.length,1);
  assert.equal(await p.getByRole('dialog').count(),0);
  assert.equal(conexiones,2);
  assert.deepEqual(individuales,[0,1].map(()=>({aceptado:true,version:VERSION_CONSENTIMIENTO_LLAMADA,
    usar_memoria:false,usar_agent_connect:false,probar_herramientas:true})));
  await btn('Pista').click();
  await p.locator('.sbo-call').getByRole('button',{name:'Silenciar',exact:true}).click();
  await btn('Subtítulos').click();
  await p.getByLabel('Mensaje de la llamada').fill('Conversamos aquí');
  await btn('Enviar a la llamada').click();
  await p.locator('.sb-subtitulos').getByText(/Conversamos aquí/).waitFor();
  await btn('Cerrar').click();
  await btn('Estudio').click();
  assert.equal(p.url(),original);
  assert.ok(await lienzo.evaluate(el=>el===document.querySelector('.sbo-lienzo')));
  assert.deepEqual(await pistas(),['ended','live']);
  await btn('Colgar').click();
  await btn('Hablar con Lya y Alfi').waitFor();
  assert.deepEqual(await pistas(),['ended','ended']);
  assert.deepEqual(await posicion(),pausaManual);
  assert.ok(!(await play.isDisabled()));
  assert.equal(acciones.filter(a=>a.accion==='llamar').length,1);
  await btn('Transcripción y acta').click();
  const guardar=btn('Generar y guardar acta');
  await guardar.waitFor();
  assert.ok(await guardar.isDisabled());
  const descarga=p.waitForEvent('download');
  await btn('Solo transcripción').click();
  assert.match((await descarga).suggestedFilename(),/^transcripcion-.*md$/);
  assert.deepEqual(actas,[]);
  await p.getByRole('checkbox',{name:/Al solicitar el acta/}).check();
  await guardar.click();
  await btn('Descargar acta').waitFor();
  await btn('Cerrar').click();
  await btn('Transcripción y acta').click();
  await btn('Descargar acta').waitFor();
  assert.equal(actas.length,1);
  assert.deepEqual(actas[0].consentimiento,{aceptado:true,version:VERSION_CONSENTIMIENTO_ACTA});
  assert.deepEqual(actas[0].mensajes.map(m=>m.texto),['Entramos al estudio de prueba.','Conversamos aquí']);
  assert.equal(p.url(),original);

  // La música activa se recupera también si el servidor rechaza la firma o
  // si el WebSocket se cierra de forma anómala. El rechazo no pide micrófono.
  await btn('Cerrar').click();
  await p.getByRole('dialog').waitFor({state:'hidden'});
  await play.click();
  await p.waitForFunction(t=>!window.qaActivo.paused&&window.qaActivo.currentTime>t,pausaManual.tiempo);
  rechazarSiguiente=true;
  await btn('Hablar con Lya y Alfi').click();
  await hablar.click();
  await p.getByText('Ensayo sin autorización.',{exact:true}).waitFor();
  await p.waitForFunction(()=>!window.qaActivo.paused);
  assert.deepEqual(await pistas(),['ended','ended']);
  assert.equal(conexiones,2);
  assert.ok((await posicion()).mismo);
  rechazarSiguiente=false;
  await hablar.click();
  await sala.locator('.sbo-call').getByText(/En llamada/).waitFor();
  const pausaCorte=await posicion();
  assert.ok(pausaCorte.pausado);
  assert.ok(await play.isDisabled());
  await canal.close({code:1011,reason:'Fallo de prueba'});
  await p.waitForFunction(t=>!window.qaActivo.paused&&window.qaActivo.currentTime>t,pausaCorte.tiempo);
  assert.deepEqual(await pistas(),['ended','ended','ended']);
  assert.equal(conexiones,3);
  assert.ok((await posicion()).mismo);
  await btn('Hablar con Lya y Alfi').click();
  await p.getByText(/Se interrumpió la llamada .*1011/).waitFor();
  await btn('Cerrar').click();
  assert.equal(contextos.length,1);
  assert.equal(cierres,3);
  assert.deepEqual(errores,[]);
  console.log('EST-07',width,'PCM real sintético, silencio, recuperación tras rechazo y código 1011; micrófonos liberados');
});

// EST-07 · El transporte a la carta también debe respetar el foco de voz.
// No se abre la conexión real con ElevenLabs: todos los RPC y el socket
// de llamada se resuelven dentro de este fixture.
test('EST-07 · radio pública, permiso de micrófono rechazado y retorno de la misma fuente',{timeout:90000},async t=>{
  const origen='http://127.0.0.1:8796';
  const url='wss://lya-radio.invalid/privada';
  const fixture=await abrirFixture({salon:true});
  t.after(fixture.close);
  fixture.prepararCatalogoDev();
  const navegadorCanal=process.env.DJ_BROWSER_CHANNEL||'msedge';
  const b=await chromium.launch({...(navegadorCanal==='chromium'?{}:{channel:navegadorCanal}),args:['--enable-unsafe-swiftshader']});
  t.after(()=>b.close());
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(20000);
  const rpc=await resolverRpc('sesionSalon','cerrarAgente','iniciarAgente','estadoVozPruebaLya','registrarReproduccion');
  let canal,conexiones=0,cierres=0;
  const errores=[];
  p.on('pageerror',e=>errores.push(e.message));
  await p.addInitScript(()=>{
    localStorage.setItem('base44_access_token','qa-local-emisor');
    window.qaPistas=[];
    window.qaRechazar=true;
    window.qaSolicitudes=0;
    navigator.mediaDevices.getUserMedia=async()=>{
      window.qaSolicitudes++;
      if(window.qaRechazar)throw new DOMException('Permiso sintético denegado','NotAllowedError');
      const s=new AudioContext().createMediaStreamDestination().stream;
      window.qaPistas.push(s.getAudioTracks()[0]);
      return s;
    };
  });
  const pcm=new Int16Array(90*16000);
  for(let i=0;i<pcm.length;i++)pcm[i]=2200*Math.sin(i*440*Math.PI/8000);
  const medio=Buffer.from(crearWav(new Uint8Array(pcm.buffer)));
  await p.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin!==origen)return r.abort();
    if(u.pathname.endsWith('/entities/User/me'))return r.fulfill({json:{...cuentasStartupFixture.emisor,role:'admin'}});
    if(u.pathname===rpc.estadoVozPruebaLya)return r.fulfill({json:{result:{enPruebas:true,configurada:true,vozHabitual:false,perfil:{listo:true}}}});
    if(u.pathname===rpc.sesionSalon)return r.fulfill({json:{result:{estado:'vinculo',ajustes:[]}}});
    if(u.pathname===rpc.iniciarAgente)return r.fulfill({json:{result:{disponible:true,signed_url:url,variables:{}}}});
    if(u.pathname===rpc.cerrarAgente){cierres++;return r.fulfill({json:{result:{ok:true}}});}
    if(u.pathname.startsWith('/api/audio/')){
      const rango=/^bytes=(\d+)-(\d*)$/.exec(req.headers().range||'');
      if(!rango)return r.fulfill({status:200,contentType:'audio/wav',body:medio,headers:{'accept-ranges':'bytes'}});
      const a=Number(rango[1]),fin=Math.min(medio.length-1,rango[2]?Number(rango[2]):medio.length-1);
      return r.fulfill({status:206,contentType:'audio/wav',body:medio.subarray(a,fin+1),headers:{'accept-ranges':'bytes','content-range':'bytes '+a+'-'+fin+'/'+medio.length}});
    }
    if(req.method()==='POST'){
      if(u.pathname.includes('/analytics/')||u.pathname.includes('/app-logs/'))return r.fulfill({status:204});
      // Las mediciones de escucha se simulan y no se escriben en Base44.
      if(u.pathname===rpc.registrarReproduccion)return r.fulfill({json:{result:{ok:true}}});
      errores.push('POST no previsto: '+u.pathname);
      return r.abort();
    }
    return r.continue({headers:{...req.headers(),'Base44-App-Id':'fixture-sdd-local','Base44-Api-Url':fixture.origin,'Base44-Service-Authorization':'Bearer fixture','X-Data-Env':'dev'}});
  });
  await p.routeWebSocket(/.*/,ws=>{
    if(ws.url()!==url){errores.push('Socket externo');return ws.close();}
    conexiones++;canal=ws;
    ws.onMessage(raw=>{
      if(JSON.parse(raw).type==='conversation_initiation_client_data')ws.send(JSON.stringify({type:'conversation_initiation_metadata',conversation_initiation_metadata_event:{conversation_id:'conv_radio_qa'}}));
    });
  });
  const btn=name=>p.getByRole('button',{name,exact:true});
  await p.goto(origen+'/orbital-radio');
  await btn('Escuchar originales').click();
  await p.waitForFunction(()=>{const a=document.querySelector('audio[hidden]');return a&&!a.paused&&a.currentTime>.5;});
  await p.evaluate(()=>{window.qaRadio=document.querySelector('audio[hidden]');window.qaSrc=window.qaRadio.src;});
  await p.getByRole('link',{name:'Hablar con Lya y Alfi',exact:true}).click();
  const hablar=btn('Aceptar y hablar con Lya de prueba');
  await hablar.click();
  await p.getByText(/Necesitas permitir el micrófono/).waitFor();
  await p.waitForFunction(()=>!window.qaRadio.paused&&window.qaRadio.src===window.qaSrc);
  assert.equal(conexiones,0);
  assert.equal(await p.evaluate(()=>window.qaSolicitudes),1);
  await p.evaluate(()=>window.qaRechazar=false);
  await hablar.click();
  await p.locator('.sbo-call').getByText(/En llamada/).waitFor();
  const pausa=await p.evaluate(()=>({tiempo:window.qaRadio.currentTime,pausado:window.qaRadio.paused,fuente:window.qaRadio.src}));
  assert.ok(pausa.pausado);
  const play=p.locator('.sb-transport').getByRole('button',{name:'Reproducir',exact:true});
  assert.ok(await play.isDisabled());
  await play.evaluate(n=>n.click());
  assert.equal(await p.evaluate(()=>window.qaRadio.currentTime),pausa.tiempo);
  await canal.close({code:1011,reason:'Desconexión de prueba'});
  await p.waitForFunction(t=>!window.qaRadio.paused&&window.qaRadio.currentTime>t&&window.qaRadio.src===window.qaSrc,pausa.tiempo);
  assert.equal(await p.evaluate(()=>window.qaPistas[0].readyState),'ended');
  assert.equal(cierres,1);
  assert.equal(conexiones,1);
  assert.deepEqual(errores,[]);
  console.log('EST-07 radio: rechazo de permiso sin socket, recuperación, foco bloqueado y cierre 1011');
});
