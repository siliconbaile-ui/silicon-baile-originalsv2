import {test} from 'node:test';
import assert from 'node:assert/strict';
import {descargarModelo,leerModelo} from '../src/engine/astra63/modelo-blender.js';

test('NAV-10 · modelo reintenta una interrupción y evita la respuesta anterior',async t=>{
  const llamadas=[];
  t.mock.method(globalThis,'fetch',async (_,op)=>{
    llamadas.push(op.cache);
    if(llamadas.length===1)return new Response(null,{status:503});
    return new Response(new Uint8Array([1,2,3]));
  });
  const data=await descargarModelo('local',new AbortController().signal);
  assert.deepEqual([...new Uint8Array(data)],[1,2,3]);
  assert.deepEqual(llamadas,['default','reload']);
});
test('NAV-10 · una descarga bloqueada tiene dos plazos y se libera',async t=>{
  const peticiones=t.mock.method(globalThis,'fetch',async (_,op)=>({
    ok:true,arrayBuffer:()=>new Promise((_,fallar)=>op.signal.addEventListener('abort',()=>fallar(op.signal.reason))),
  }));
  await assert.rejects(descargarModelo('local',new AbortController().signal,10),{name:'AbortError'});
  assert.equal(peticiones.mock.callCount(),2);
});
test('NAV-10 · no insistir al salir del salón ni ante permisos insuficientes',async t=>{
  const control=new AbortController();
  const peticiones=t.mock.method(globalThis,'fetch',async ()=>new Response(null,{status:403}));
  await assert.rejects(descargarModelo('local',control.signal));
  control.abort();
  await assert.rejects(descargarModelo('local',control.signal),{name:'AbortError'});
  assert.equal(peticiones.mock.callCount(),1);
  await assert.rejects(leerModelo(new TextEncoder().encode('<html>iniciar sesión</html>').buffer),/GLB/);
});
