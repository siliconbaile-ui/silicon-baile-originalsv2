import test from 'node:test';
import assert from 'node:assert/strict';
import {marcarVista, recuperarVista, claveNave, enlaceInterno} from '../src/components/silicon/radio/nave/ruta-nave.js';

function marco(){
  const datos=new Map();
  return {self:{},top:{},sessionStorage:{getItem:k=>datos.get(k),setItem:(k,v)=>datos.set(k,v),removeItem:k=>datos.delete(k)}};
}
test('NAV-09 · la pestaña del editor recuerda solo sala y cápsula, nunca una llamada',()=>{
  const w=marco();
  marcarVista(w,'#salon-orbital','cowork',90);
  assert.deepEqual(recuperarVista(w,101),{sala:'#salon-orbital',llegada:'cowork'});
  assert.equal(recuperarVista(w,90+16*60000),null);
  marcarVista(w,'#hablar','otro',200);
  assert.deepEqual(recuperarVista(w,201),{sala:'#salon-orbital',llegada:null});
  marcarVista(w,'#radio',null,300);
  assert.equal(recuperarVista(w,301),null);
  w.top=w.self;
  marcarVista(w,'#ascenso');
  assert.equal(w.sessionStorage.getItem(claveNave),undefined);
});
test('NAV-09 · ignora estado manipulado y funciona sin almacenamiento',()=>{
  const w=marco();
  for(const v of ['basura','{}','{"sala":"#hablar","ahora":20}','{"sala":"#ascenso","ahora":150}']){
    w.sessionStorage.setItem(claveNave,v);
    assert.equal(recuperarVista(w,100),null);
  }
  Object.defineProperty(w,'sessionStorage',{get(){throw Error('bloqueado');}});
  marcarVista(w,'#ascenso');
  assert.equal(recuperarVista(w),null);
});
test('NAV-09 · confirmación cancelada, descarga, nueva pestaña y anclas externas conservan su función',()=>{
  const link={hasAttribute:()=>false,getAttribute:()=>'#ascenso'};
  const click={button:0,target:{closest:()=>link}};
  assert.equal(enlaceInterno(click),'#ascenso');
  for(const k of ['defaultPrevented','altKey','ctrlKey','metaKey','shiftKey'])assert.equal(enlaceInterno({...click,[k]:true}),null);
  for(const cambio of [{target:'_blank'},{hasAttribute:()=>true},{getAttribute:()=>'#contenido'}])
    assert.equal(enlaceInterno({...click,target:{closest:()=>({...link,...cambio})}}),null);
});
