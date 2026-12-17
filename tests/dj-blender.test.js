import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {montarEstudio} from '../src/components/silicon/radio/nave/estudio-vivo.js';
import {Group,Vector3} from 'three';
import {prepararDj} from '../src/engine/astra63/dj-astroturista.js';
import {alturaFader,fondoFader,gestoDj,giraPlato,recorridoFader} from '../src/engine/astra63/mesa-dj.js';
import {leerModelo} from '../src/engine/astra63/modelo-blender.js';

const ruta=new URL('../src/components/silicon/radio/nave/dj-astroturista.glb.gz',import.meta.url);
const posicion=h=>h.getWorldPosition(new Vector3());
async function modelo(){
  const bytes=await readFile(ruta);
  assert.ok(bytes.length<500000);
  return leerModelo(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
}
function yema(scene,side){
  const proximal=scene.getObjectByName(side+'Index1'), distal=scene.getObjectByName(side+'Index2');
  return posicion(distal).sub(posicion(proximal)).multiplyScalar(.85).add(posicion(distal));
}
test('DJ Blender · las dos yemas alcanzan los platos y el crossfader incluso en órbita',async t=>{
  const gltf=await modelo();
  assert.match(gltf.parser.json.asset.generator,/Blender/);
  const actor=prepararDj(gltf);
  t.after(()=>actor.eliminar());
  for(const elevacion of [0,.25]){
    actor.posar('plato-a',0,0,0,elevacion,1/60,true);
    for(const [lado,signo] of [['Left',1],['Right',-1]]){
      const punta=yema(actor.scene,lado);
      assert.ok(Math.hypot(punta.x-signo*.93,punta.z+2)<.36);
      assert.ok(Math.abs(punta.y-1.69)<.012);
    }
    for(const fader of [0,.25,.5,.75,1]){
      actor.posar('fundido',fader,0,0,elevacion,1/60,true);
      const meta=new Vector3((2*fader-1)*recorridoFader,alturaFader,fondoFader);
      const error=yema(actor.scene,'Right').distanceTo(meta);
      assert.ok(error<.012,'desviación del fader '+error);
    }
    actor.posar('escucha',1,0,0,elevacion,1/60,true);
    const distancia=yema(actor.scene,'Left').distanceTo(posicion(actor.scene.getObjectByName('Head')));
    assert.ok(distancia<.26 && distancia>.09,'auricular');
  }
});
test('DJ Blender · gesto a partir de los dos platos, voz, reposo y mando manual',()=>{
  assert.equal(gestoDj({sonando:false,esVoz:true}),'espera');
  assert.equal(gestoDj({sonando:true,consola:{plato:'b'}}),'plato-b');
  assert.equal(gestoDj({sonando:true,consola:{plato:'a'}}),'plato-a');
  assert.equal(gestoDj({sonando:true,cruce:true}),'fundido');
  assert.equal(gestoDj({sonando:true,esVoz:true}),'escucha');
  assert.equal(gestoDj({mesaManual:{current:{fader:0}},cruce:true}),'manual');
});
test('DJ Blender · se liberan geometrías, materiales y esqueletos al salir o recibir un archivo incompleto',async()=>{
  for(const incompleto of [false,true]){
    const gltf=await modelo();
    const recursos=new Set(),liberados=new Set();
    gltf.scene.traverse(n=>{
      if(n.isSkinnedMesh){
        if(!n.skeleton.boneTexture)n.skeleton.computeBoneTexture();
        recursos.add(n.geometry);recursos.add(n.material);recursos.add(n.skeleton.boneTexture);
      }
    });
    for(const r of recursos)r.addEventListener('dispose',()=>liberados.add(r));
    if(incompleto){
      gltf.scene.getObjectByName('LeftIndex1').name='Falta';
      assert.throws(()=>prepararDj(gltf),/LeftIndex1/);
    }else prepararDj(gltf).eliminar();
    assert.equal(liberados.size,recursos.size);
  }
});

test('Los platos siguen la reproducción individual, el fundido y la pausa manual',()=>{
  const enGiro=estado=>['a','b'].filter(lado=>giraPlato(lado,estado));
  const auto={sonando:true,consola:{plato:'b'}};
  assert.deepEqual(enGiro(auto),['b']);
  assert.deepEqual(enGiro({...auto,cruce:true}),['a','b']);
  assert.deepEqual(enGiro({...auto,sonando:false}),[]);
  assert.deepEqual(enGiro({...auto,mesaManual:{current:{a:true,b:false}}}),['a']);
  assert.deepEqual(enGiro({...auto,mesaManual:{current:{a:false,b:false}}}),[]);
});

test('El DJ conserva el rostro de Alfi con color y pesos en la malla Blender',async t=>{
  const gltf=await modelo();
  const actor=prepararDj(gltf);
  t.after(()=>actor.eliminar());
  let piel;
  actor.scene.traverse(n=>{if(n.material?.name==='Astroturista · piel')piel=n;});
  assert.ok(piel?.isSkinnedMesh);
  const {color,position,skinWeight}=piel.geometry.attributes;
  assert.ok(color.count>1000);
  assert.equal(position.count,color.count);
  assert.equal(position.count,skinWeight.count);
  assert.equal(piel.material.vertexColors,true);
  assert.ok(new Set(color.array).size>32);
});

test('Estudio · el turno conjunto activa solo el centro y cada agente tiene su medidor',()=>{
  const mundo=new Group();
  const estudio=montarEstudio({mundo,centro:0,caja(){},cilindro(){},halo:()=>({material:{}})});
  const barras=mundo.children[0];
  estudio.actualizar([0,0,0],.016,true);
  const base=barras.instanceColor.array.slice();
  for(const canal of [2,1,0]){
    estudio.actualizar([0,1,2].map(i=>i===canal?1:0),.016,false);
    const ahora=barras.instanceColor.array;
    for(let i=0;i<3;i++){
      const tramo=a=>a.subarray(i*48,(i+1)*48);
      if(i===canal)assert.notDeepEqual(tramo(ahora),tramo(base));
      else assert.deepEqual(tramo(ahora),tramo(base));
    }
  }
  barras.geometry.dispose();
  barras.material.dispose();
  barras.dispose();
});

test('DJ-10 · reposo asimétrico y cambio progresivo de mirada al cambiar de plato',async t=>{
  const actor=prepararDj(await modelo());
  t.after(()=>actor.eliminar());
  actor.posar('espera',.5,0,0,0,1/60,true);
  assert.ok(Math.abs(yema(actor.scene,'Right').x)<.4);
  assert.ok(yema(actor.scene,'Left').x>.6);
  const frente=()=>actor.scene.getObjectByName('Head').getWorldDirection(new Vector3()).x;
  for(const [gesto,signo] of [['plato-a',-1],['plato-b',1]]){
    for(let i=0;i<32;i++){
      const antes=frente();
      actor.posar(gesto,.5,i/60,.4,0,1/60,false);
      assert.ok(Math.abs(frente()-antes)<.15);
    }
    assert.ok(frente()*signo>.2);
  }
});
