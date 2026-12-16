import test from 'node:test';
import assert from 'node:assert/strict';
import { crearAltavoz } from '../src/lib/agent-audio.js';
import { PRIMER_MENSAJE_LYA } from '../src/lib/lya-conocimiento.js';
import {
  VOZ_LYA, VOZ_ALFI, contextualizarDuo, fragmentosDeVoz, perfilIndividualLya,
  saludoCompatible, vozDeEvento,
} from '../src/lib/salon-voz.js';

test('VOZ-09.1 · La identidad de Lya no admite la voz de Alfi, ni siquiera en una ficha previa',()=>{
  assert.equal(VOZ_LYA,'Zd4IDDMASsg4bR4owiSg');
  assert.equal(VOZ_ALFI,'b9zH3RUFagRj96TIbiLc');
  const ficha={agent_id:'agente',conversation_config:{
    tts:{voice_id:VOZ_LYA},agent:{first_message:PRIMER_MENSAJE_LYA},
  }};
  assert.equal(perfilIndividualLya(ficha,'agente'),true);
  for (const cambiar of [
    f=>f.agent_id='otro',
    f=>f.archived=true,
    f=>f.conversation_config.tts.voice_id=VOZ_ALFI,
    f=>f.conversation_config.tts.supported_voices=[{label:'alfi',voice_id:VOZ_ALFI}],
    f=>f.conversation_config.agent.first_message='Soy Alfi',
    f=>f.platform_settings={overrides:{conversation_config_override:{tts:{voice_id:true}}}},
  ]) {
    const copia=structuredClone(ficha);
    cambiar(copia);
    assert.equal(perfilIndividualLya(copia,'agente'),false);
  }
});

test('VOZ-09.2 · La cabina recibe una instrucción de contexto al conectar, sin escribir por el participante',()=>{
  const tramas=[];
  const s={voz:'lya',listo:true,ws:{send:t=>tramas.push(JSON.parse(t))}};
  contextualizarDuo(s);
  s.voz='duo';
  s.listo=false;
  contextualizarDuo(s);
  assert.equal(tramas.length,0);
  s.listo=true;
  contextualizarDuo(s);
  contextualizarDuo(s);
  assert.equal(tramas.length,1);
  const [mensaje]=tramas;
  assert.equal(mensaje.type,'contextual_update');
  assert.match(mensaje.text,/Alfi es el DJ Astroturista.*masculino/);
  assert.match(mensaje.text,/Lya es la agente.*femenino/);
  assert.match(mensaje.text,/<alfi>Soy Alfi, el DJ Astroturista\. Estoy listo.*<\/alfi>/);
  assert.equal(saludoCompatible('Soy Lya. <alfi>Y yo soy Alfi, el DJ Astroturista.</alfi>'),true);
  assert.equal(saludoCompatible('<alfi>Me llamo Lya.</alfi>'),false);
});

test('VOZ-09.3 · Una intervención mixta se divide solo cuando las marcas del agente son válidas',()=>{
  const texto='Soy Lya. <alfi>Soy Alfi.</alfi>';
  assert.deepEqual(fragmentosDeVoz({quien:'agente',texto},'duo'),[
    {nombre:'Lya',texto:'Soy Lya.'},{nombre:'Alfi',texto:'Soy Alfi.'},
  ]);
  assert.deepEqual(fragmentosDeVoz({quien:'tu',texto},'duo'),[{nombre:'Tú',texto}]);
  for(const t of ['Bienvenido','<alfi>Hola','<alfi> </alfi>','<alfi><alfi>Hola</alfi></alfi>']){
    assert.deepEqual(fragmentosDeVoz({quien:'agente',texto:t},'duo'),[{nombre:'Lya y Alfi',texto:t}]);
  }
});

test('VOZ-09.3 · El indicador sigue el audio en reproducción incluso si el turno siguiente ya llegó',()=>{
  const ctx={currentTime:0,createBuffer:()=>({duration:1,getChannelData:()=>new Float32Array(1)}),
    createBufferSource:()=>({connect(){},start(){},stop(){}})};
  const altavoz=crearAltavoz(ctx);
  const mensajes=[
    {quien:'agente',texto:'<alfi>Listo.</alfi>',evento:0},
    {quien:'agente',texto:'Soy Lya. <alfi>Y yo Alfi.</alfi>',evento:1},
    {quien:'tu',texto:'<alfi>Yo</alfi>',evento:2},
  ];
  const voz=()=>vozDeEvento('duo',mensajes,altavoz.evento());
  altavoz.reproducir('AAA=',0);
  altavoz.reproducir('AAA=',1);
  assert.equal(voz(),'duo');
  ctx.currentTime=.2;
  assert.equal(voz(),'alfi');
  ctx.currentTime=1.2;
  assert.equal(voz(),'duo');
  assert.equal(vozDeEvento('duo',mensajes,2),'duo');
  assert.equal(vozDeEvento('lya',mensajes,0),'lya');
  altavoz.callar();
  assert.equal(altavoz.evento(),null);
});
