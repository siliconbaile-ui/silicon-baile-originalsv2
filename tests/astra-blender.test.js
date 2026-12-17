import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Box3,Vector3} from 'three';
import {leerViajero} from '../src/engine/astra63/viajero.js';
import {crearTraje} from '../src/components/silicon/radio/nave/traje-orbital.js';

const archivo=new URL('../src/components/silicon/radio/nave/viajero.glb.gz',import.meta.url);
const cargar=async()=>{
  const datos=await readFile(archivo);
  const glb=datos.buffer.slice(datos.byteOffset,datos.byteOffset+datos.byteLength);
  return leerViajero(glb);
};

function piezas(scene){
  const mallas=[];
  scene.traverse(o=>{if(o.isMesh)mallas.push(o);});
  return mallas;
}

test('BL-01 · GLB móvil de Blender, tres acciones y solo el viajero',async()=>{
  const {scene,animations,parser}=await cargar();
  assert.match(parser.json.asset.generator,/Blender/i);
  assert.ok((await readFile(archivo)).length<=1024*1024,'Presupuesto de 1 MiB para el traje');
  assert.deepEqual(animations.map(a=>a.name).sort(),['bounce_mid_120','walk','zero_g_float']);
  assert.ok(animations.every(a=>a.duration>0 && a.tracks.length>0));
  scene.traverse(o=>assert.ok(!o.isCamera && !o.isLight && (!o.isMesh || o.isSkinnedMesh)));
  const meshes=piezas(scene);
  const materiales=new Set(meshes.flatMap(m=>m.material));
  assert.equal(materiales.size,4);
  assert.ok([...materiales].some(m=>/visor/i.test(m.name)));
  assert.ok(meshes.reduce((s,m)=>s+(m.geometry.index?.count??m.geometry.attributes.position.count)/3,0)<=25000);
  for(const m of meshes){
    assert.equal(m.skeleton.bones.length,52);
    const {skinWeight:w}=m.geometry.attributes;
    for(let i=0;i<w.count;i++)assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<.001);
  }
});

for(const puerta of ['recepcion','cowork'])test('BL-02 · orientación, piso, baile y aterrizaje en '+puerta,async t=>{
  const {prepararViajero}=await import('../src/engine/astra63/viajero.js');
  const {grupo,control,posar}=crearTraje(puerta);
  const actor=prepararViajero(await cargar(),puerta);
  t.after(()=>actor.eliminar());
  grupo.add(actor.scene);
  const visor=piezas(actor.scene).find(m=>/visor/i.test(m.material.name));
  const cabeza=actor.scene.getObjectByName('Head');
  const piso=3.6;
  const medir=(cambios={})=>{
    const p={tiempo:0,paso:0,marcha:0,flotando:0,reloj:0,danza:0,ritmo:0,rumbo:0,dt:-1,...cambios};
    grupo.position.set(2,piso+p.flotando*.6,5);
    posar(p);
    actor.aplicar(control,p);
    grupo.updateMatrixWorld(true);
    const caja=new Box3().setFromObject(actor.scene,true);
    assert.ok(caja.max.y-caja.min.y>1 && caja.max.y-caja.min.y<2.5);
    const frente=new Box3().setFromObject(visor,true).getCenter(new Vector3()).sub(cabeza.getWorldPosition(new Vector3()));
    return {frente,suela:caja.min.y-piso};
  };
  assert.ok(medir().frente.z<-.05,'En reposo mira al escenario');
  assert.ok(medir({rumbo:Math.PI/2}).frente.x<-.05,'Un giro de 90° se aplica una vez');
  for(let i=0;i<8;i++){
    const paso=i*Math.PI/4;
    assert.ok(Math.abs(medir({marcha:1,paso}).suela)<.015,'Hay una bota en apoyo al caminar');
    const baile=medir({danza:1,reloj:paso/3.1,tiempo:i/8});
    assert.ok(baile.frente.z>.03,'Al bailar mira a cámara');
    assert.ok(Math.abs(baile.suela)<.015,'Hay una bota en apoyo al bailar');
  }
  assert.ok(medir({flotando:1}).suela>.60);
  assert.ok(Math.abs(medir().suela)<.015,'Regresa a la cota del piso');
});

test('BL-02 · rechaza acciones incompletas y esqueletos dañados',async()=>{
  const {prepararViajero}=await import('../src/engine/astra63/viajero.js');
  const sinBaile=await cargar();
  sinBaile.animations=sinBaile.animations.filter(a=>a.name!=='bounce_mid_120');
  assert.throws(()=>prepararViajero(sinBaile,'recepcion'));
  const sinHuesos=await cargar();
  sinHuesos.scene.getObjectByName('Hips').removeFromParent();
  for(const mesh of piezas(sinHuesos.scene))mesh.skeleton.bones.length=0;
  assert.throws(()=>prepararViajero(sinHuesos,'cowork'));
});

test('BL-03 · al desmontar se liberan mallas, materiales y texturas de huesos compartidas',async()=>{
  const {prepararViajero}=await import('../src/engine/astra63/viajero.js');
  const actor=prepararViajero(await cargar(),'recepcion');
  const recursos=new Set();
  for(const m of piezas(actor.scene)){
    recursos.add(m.geometry);
    for(const mat of [m.material].flat())recursos.add(mat);
    if(!m.skeleton.boneTexture)m.skeleton.computeBoneTexture();
    recursos.add(m.skeleton.boneTexture);
  }
  assert.ok(recursos.size>0);
  const liberados=new Set();
  for(const r of recursos)r.addEventListener('dispose',()=>liberados.add(r));
  actor.eliminar();
  assert.equal(liberados.size,recursos.size);
});
