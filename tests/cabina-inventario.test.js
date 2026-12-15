import test from 'node:test';
import assert from 'node:assert/strict';
import { consultarCabina, ALFI_AGENTE, NOMBRE_CABINA } from '../src/lib/cabina-inventario.js';
import { VOZ_ALFI } from '../src/lib/salon-voz.js';

test('Sin Grant se detiene antes de consultar voces y perfiles',async()=>{
  const pedidos=[];
  const r=await consultarCabina(async ruta=>{pedidos.push(ruta);return {workspace_id:'espacio1',subscription:{tier:'creator'}};});
  assert.deepEqual(pedidos,['/v1/user']);
  assert.deepEqual(r,{estado:'workspace'});
});
test('No confunde al DJ con Alfi ni devuelve datos de terceros',async()=>{
  const r=await consultarCabina(async ruta=>{
    if(ruta==='/v1/user')return {workspace_id:'espacio1',subscription:{tier:'startup_grant'},email:'privado'};
    if(ruta.endsWith(ALFI_AGENTE))throw Object.assign(new Error(),{status:404});
    if(ruta.endsWith(VOZ_ALFI))throw Object.assign(new Error(),{status:403});
    if(ruta.includes('agents?'))return {has_more:false,agents:[{name:NOMBRE_CABINA+' (Copied)'}]};
    return {voice_id:ruta.split('/').at(-1)};
  });
  assert.deepEqual(r,{estado:'grant',espacio:'espacio1',lya:'disponible',alfi:'ausente',dj:'permiso',perfiles:0});
});
