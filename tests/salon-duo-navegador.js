import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { fromJSON } from 'seroval';
import { resolverRpc } from './fixtures/rpc-local.js';
import { abrirFixture, cuentasStartupFixture } from './fixtures/base44-local.js';
import { VERSION_DUO } from '../src/lib/salon-voz.js';

test('SB-S4-04 · dúo simulado, un solo permiso, subtítulos sin duplicados e interrupción', {timeout:65000},async t=>{
  const origen='http://127.0.0.1:8796';
  const url='wss://duo.invalid/privada';
  const fixture=await abrirFixture({salon:true});
  t.after(fixture.close);
  const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
  t.after(()=>b.close());
  const p=await b.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(12000);
  const rpc=await resolverRpc('sesionSalon','cerrarAgente');
  const acciones=[],errores=[];
  let canal, cierres=0, conexiones=0;
  let diagnostico={estado:'vinculo',ajustes:['ELEVENLABS_GRANT_WORKSPACE_ID','SB_DUO_AGENT_ID','SB_DUO_VERSION_ID','SB_DUO_VERSION_AUTORIZADA']};
  p.on('pageerror',e=>errores.push(e.message));
  await p.addInitScript(()=>{
    localStorage.setItem('base44_access_token','qa-local-emisor');
    window.pistas=[];
    navigator.mediaDevices.getUserMedia=async()=>{
      const s=new AudioContext().createMediaStreamDestination().stream;
      window.pistas.push(s.getAudioTracks()[0]);
      return s;
    };
  });
  const pistas=()=>p.evaluate(()=>window.pistas.map(x=>x.readyState));
  await p.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin!==origen)return r.abort();
    if(u.pathname.endsWith('/entities/User/me'))return r.fulfill({json:{...cuentasStartupFixture.emisor,role:'admin'}});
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
    if(ws.url()!==url){errores.push('Conexión externa');return ws.close();}
    conexiones++;
    ws.onMessage(raw=>{
      if(JSON.parse(raw).type!=='conversation_initiation_client_data')return;
      canal=ws;
      ws.send(JSON.stringify({type:'conversation_initiation_metadata',
        conversation_initiation_metadata_event:{conversation_id:'conv_duo_qa'}}));
      for(let i=0;i<2;i++)ws.send(JSON.stringify({type:'agent_response',
        agent_response_event:{agent_response:'Entramos al estudio de prueba.',event_id:1}}));
    });
  });
  const btn=name=>p.getByRole('button',{name,exact:true});
  await p.goto(origen+'/orbital-radio#salon-orbital');
  await btn('Lya y Alfi').click();
  await btn('Voz con ElevenLabs').click();
  await btn('Comprobar dúo sin llamar').click();
  await p.getByText('Ajustes por revisar en Base44 (4)',{exact:true}).click();
  for(const nombre of diagnostico.ajustes) await p.getByText(nombre,{exact:true}).waitFor();
  assert.equal(await btn('Llamar al dúo').count(),0);
  assert.deepEqual(await pistas(),[]);
  assert.equal(conexiones,0);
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
  assert.equal(await p.locator('.sb-call-dock').isVisible(),false);
  await btn('Subtítulos').click();
  assert.equal(await p.locator('.sb-subtitulos p').count(),1);
  await btn('Cerrar').click();
  canal.send(JSON.stringify({type:'audio',audio_event:{audio_base_64:Buffer.alloc(64000).toString('base64')}}));
  await sala.getByText(/Hablando/).waitFor();
  canal.send(JSON.stringify({type:'interruption'}));
  await sala.getByText(/En llamada/).waitFor();
  canal.send(JSON.stringify({type:'user_transcript',user_transcription_event:{user_transcript:'Mi frase privada'}}));
  await sala.locator('.sbo-caption').getByText('Tú').waitFor();
  await sala.getByRole('button',{name:'Silenciar',exact:true}).click();
  await sala.getByText(/Micrófono silenciado/).waitFor();
  await btn('Colgar').click();
  await btn('Lya y Alfi').waitFor();
  assert.deepEqual(await pistas(),['ended']);
  assert.equal(cierres,1);
  assert.equal(await sala.locator('.sbo-caption').count(),0);
  assert.deepEqual(errores,[]);
});
