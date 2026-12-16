import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspeccionEditorial } from '../src/lib/brie-editorial.server.js';
import { estadoDuo, VOZ_ALFI } from '../src/lib/salon-voz.js';
import { VOZ_ENSAYO } from '../src/lib/lya-perfil-qa.js';

const revision='2026-12-13T13:00:00.000Z';
const ahora=Date.parse(revision)+5000;
function fixture() {
  const filas={
    CapituloPodcast:{id:'c1',version:2,updated_date:revision,aprobado_en:revision,estado:'aprobado',titulo:'Sur',
      owner_id:'cliente',passport_id:'empresa',objetivo:'Edición',guion:'Un turno',fuentes:'Bitácora',archivo_id:'a1'},
    StartupPassport:{id:'empresa',created_by_id:'cliente'},
    ArchivoAudio:{id:'a1',sha256:'a'.repeat(64),mime:'audio/mpeg',duracion_seg:3,tamano_bytes:5000,
      derechos:'autorizado',evidencia_derechos:'acta',updated_date:revision},
  };
  const entidades=Object.fromEntries(Object.keys(filas).map(k=>[k,{get:async id=>filas[k].id===id?{...filas[k]}:null}]));
  const datos={ensayo:true,ahora,entidades,usuario:{id:'revisor',role:'admin'},solicitud:{id:'c1',version:2,revision,conforme:true}};
  return {filas,datos};
}
test('SB-S2-05 · revisión idempotente de registros, sin permiso de emisión',async()=>{
  const {datos,filas}=fixture();
  const r=await inspeccionEditorial(datos);
  assert.equal(r.estado,'revision_humana');
  assert.equal(r.publicar,false);
  assert.equal(r.consolidar,false);
  assert.deepEqual(r,await inspeccionEditorial(datos));
  filas.CapituloPodcast.guion='Otra frase';
  assert.notEqual(r.input_version,(await inspeccionEditorial(datos)).input_version);
  assert.ok(!JSON.stringify(r).includes('cliente'));
});
test('SB-S2-05 · otra empresa, rol, autor, entorno, presupuesto o ausencia de consentimiento',async()=>{
  for(const [cambiar,motivo] of [
    [({filas})=>filas.StartupPassport.created_by_id='otra','sin_acceso'],
    [({datos})=>datos.usuario.role='user','sin_acceso'],
    [({datos})=>datos.usuario.id='cliente','sin_acceso'],
    [({filas})=>filas.ArchivoAudio.created_by_id='revisor','sin_acceso'],
    [({datos})=>datos.ensayo=false,'sin_acceso'],
    [({datos})=>datos.coste=1,'presupuesto'],
    [({datos})=>datos.solicitud.conforme=false,'consentimiento'],
    [({filas})=>filas.CapituloPodcast.estado='en_revision','consentimiento'],
    [({filas})=>filas.CapituloPodcast.version=4,'stale'],
    [({filas})=>filas.ArchivoAudio.derechos='revocado','derechos'],
    [({filas})=>filas.CapituloPodcast.fuentes='','sin_fuentes'],
  ]){
    const f=fixture();
    cambiar(f);
    const r=await inspeccionEditorial(f.datos);
    assert.equal(r.estado,motivo);
    assert.equal(r.input_version,undefined);
  }
});
test('SB-S2-05 · revocación durante la consulta',async()=>{
  const {datos,filas}=fixture();
  let n=0;
  datos.entidades.ArchivoAudio.get=async()=>++n===1?filas.ArchivoAudio:null;
  assert.equal((await inspeccionEditorial(datos)).estado,'stale');
});
function llamada(){
  return {esperada:'grant1',cuenta:{workspace_id:'grant1',subscription:{tier:'grant'}},agente:'agente1',version:'version1',
    voces:[{voice_id:VOZ_ALFI},{voice_id:VOZ_ENSAYO}],derechos:true,segundos:120,
    ficha:{agent_id:'agente1',version_id:'version1',platform_settings:{auth:{enable_auth:true},privacy:{record_voice:false}},
      conversation_config:{agent:{language:'es',prompt:{prompt:'<alfi>Hola</alfi>'}},asr:{user_input_audio_format:'pcm_16000'},
        tts:{voice_id:VOZ_ENSAYO,agent_output_audio_format:'pcm_16000',supported_voices:[{label:'alfi',voice_id:VOZ_ALFI}]},
        conversation:{max_duration_seconds:120}}}};
}
test('SB-S2-04 · el dúo solo acepta dos voces verificadas, una versión privada y sin herramientas',()=>{
  assert.equal(estadoDuo(llamada()),'listo');
  for(const mutar of [
    d=>d.cuenta.workspace_id='distinto', d=>d.cuenta.subscription.tier='creator',d=>d.segundos=119,d=>d.version='otra',
    d=>d.ficha.platform_settings.auth.enable_auth=false,d=>d.ficha.platform_settings.privacy.record_voice=true,
    d=>d.voces.pop(),d=>d.derechos=false,d=>d.ficha.conversation_config.agent.prompt.tool_ids=['t'],
    d=>d.ficha.conversation_config.tts.supported_voices[0].voice_id=VOZ_ENSAYO,
    d=>d.ficha.conversation_config.agent.first_message='<alfi>Hola, soy Lya</alfi>',
    d=>d.ficha.conversation_config.agent.first_message='<alfi>Estoy lista para el viaje</alfi>',
    d=>d.ficha.conversation_config.agent.prompt.prompt='Alfi es una mujer. <alfi>Hola</alfi>',
    d=>d.ficha.conversation_config.agent.first_message='Soy Alfi, el DJ Astroturista.',
    d=>d.ficha.conversation_config.agent.first_message='<alfi>Hola',
    d=>d.ficha.conversation_config.tts.agent_output_audio_format='pcm_24000',
    d=>d.ficha.conversation_config.conversation.max_duration_seconds=121,
  ]) { const d=llamada(); mutar(d); assert.notEqual(estadoDuo(d),'listo'); }
});
test('SB-S2-01 · pies fijos fuera de los muebles y escena estable en pausa',async()=>{
  const {reparto,gesto}=await import('../src/components/silicon/radio/nave/figuracion.js');
  assert.equal(reparto.length,32);
  for(const [i,[x,z,,modo]] of reparto.entries()){
    assert.ok(Math.hypot(x,z+2)>3.5);
    if(!modo)assert.ok(Math.abs(x)<4.6);
    for(const [a,b] of reparto.slice(i+1))assert.ok(Math.hypot(x-a,z-b)>1.1);
    assert.deepEqual(gesto(i,1,modo),gesto(i,1,modo));
    assert.notDeepEqual(gesto(i,1,modo),gesto(i,2,modo));
  }
});
