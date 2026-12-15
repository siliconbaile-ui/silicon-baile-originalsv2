import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearDj,pistasLocales,unirPistas} from '../src/lib/dj-auto.js';
import {coleccionDj,pistaEnsayo} from '../src/lib/banco-dj.js';

function prueba(t,resolver){
  const pistas=[];
  let estado;
  const motor=crearDj(v=>estado=v,1,()=>{
    const m={duration:12,paused:true,currentTime:0,load(){this.currentTime=0;},
      getAttribute(k){return this[k];},removeAttribute(k){delete this[k];},
      pause(){this.paused=true;},async play(){this.paused=false;this.onplaying?.();}};
    pistas.push(m);return m;
  },resolver);
  t.after(()=>motor.destruir());
  return {motor,pistas,leer:()=>estado};
}
test('DJ-07.1 · deduplicar selección sin aceptar documentos',()=>{
  const pista={name:'a.mp3',type:'audio/mpeg',size:2,lastModified:10};
  const pistas=pistasLocales([pista,pista,{name:'nota.txt',type:'text/plain'}]);
  assert.equal(unirPistas([],pistas).length,1);
  assert.equal(unirPistas([{id:'A'}],[{id:'B'},{id:'A'}]).length,2);
});
test('DJ-07.2 · cruce, pausa sincronizada, relevo sin reinicio y fin',t=>{
  const {motor,pistas:[a,b],leer}=prueba(t);
  motor.iniciar([{id:'podcast'},{id:'cancion'}]);
  assert.ok(!a.paused&&b.paused);
  a.currentTime=10;a.ontimeupdate();
  assert.ok(leer().cruce&&Math.abs(a.volume**2+b.volume**2-1)<.0001);
  motor.pausa();assert.ok(a.paused&&b.paused);
  motor.toggle();assert.ok(!a.paused&&!b.paused);
  b.currentTime=2;a.onended();
  assert.equal(leer().indice,1);assert.equal(leer().tiempo,2);
  motor.repetir();b.onended();assert.equal(leer().estado,'ended');
});
test('DJ-07.2 · no reproducir una firma tardía y limitar fallos',async t=>{
  let responder;
  const {motor,pistas:[a],leer}=prueba(t,()=>new Promise(ok=>responder=ok));
  motor.iniciar([{id:'privada',privada:true},{id:'b'}]);
  motor.iniciar([{id:'c'},{id:'d'}]);
  responder('https://example.invalid/privada');await Promise.resolve();
  assert.equal(a.src,'/api/audio/c');
  a.onerror();a.onerror();assert.equal(leer().estado,'error');
});
test('DJ-07.3 · banco de ensayo exclusivo de administración dev',()=>{
  const pista={coleccion:coleccionDj,sha256:'a'.repeat(64),file_uri:'mp/test',derechos:'sin_verificar',en_catalogo:false};
  assert.ok(pistaEnsayo(pista,'admin',true));
  assert.ok(!pistaEnsayo(pista,'user',true));
  assert.ok(!pistaEnsayo(pista,'admin',false));
  for(const cambio of [{derechos:'denegado'},{coleccion:'otra'},{en_catalogo:true},{sha256:null}])
    assert.ok(!pistaEnsayo({...pista,...cambio},'admin',true));
});
