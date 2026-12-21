import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Object3D } from 'three';
import { crearPublico,reparto } from '../src/components/silicon/radio/nave/figuracion.js';
import { transicionGravedad,suspension,elevacionCabina } from '../src/components/silicon/radio/nave/gravedad.js';
import { manosDj } from '../src/components/silicon/radio/nave/gestos-dj.js';

test('G-01 · ascenso escalonado y centros separados, incluso bajo la galería',()=>{
  for(let j=0;j<300;j++){
    const puntos=reparto.map(([x,z,,modo],i)=>{
      const v=suspension(i,j/7,modo,x,1);
      assert.ok(v.alza>.4 && v.alza<1.6);
      if(modo || Math.abs(x)>3.7)assert.ok(v.alza<.73);
      return [x+v.dx,z+v.dz];
    });
    puntos.forEach(([x,z],i)=>{
      for(const [a,b] of puntos.slice(i+1))assert.ok(Math.hypot(a-x,b-z)>.96);
    });
  }
});

test('G-01 · grupo articulado, sombra en suelo y aterrizaje exacto sin recrear los lotes',()=>{
  const escena=new Group(), posar=crearPublico(escena), lote=escena.children[0];
  assert.equal(posar(1),0);
  const lotes=escena.children.slice();
  assert.equal(lotes.length,4);
  const sombras=lotes.find(obj=>obj.geometry.type==='PlaneGeometry');
  const suelo=sombras.instanceMatrix.array;
  const inicio=lotes.map(obj=>obj.instanceMatrix.array.slice());
  const inicioVuelo=posar(1,.12);
  assert.ok(inicioVuelo>0 && inicioVuelo<32);
  assert.equal(posar(1,1),32);
  assert.equal(sombras.count,reparto.length);
  for(let i=13;i<suelo.length;i+=16) assert.equal(suelo[i],inicio[lotes.indexOf(sombras)][i]);
  assert.ok(lote.instanceMatrix.array[13]>inicio[0][13]+.65);
  const aire=lotes.map(obj=>obj.instanceMatrix.array.slice());
  for(const data of aire)assert.ok(data.every(Number.isFinite));
  posar(1,1);
  lotes.forEach((obj,i)=>assert.deepEqual(obj.instanceMatrix.array,aire[i]));
  posar(1,0);
  assert.equal(escena.children.length,lotes.length);
  lotes.forEach((obj,i)=>{
    assert.equal(escena.children[i],obj);
    assert.deepEqual(obj.instanceMatrix.array,inicio[i]);
  });
});

test('G-02 · manos y auriculares suben junto con el DJ',()=>{
  const escena=new Group(),torso=new Object3D(), mover=manosDj(escena,torso);
  torso.position.y=1.29;
  mover(1,.42,true);
  const partes=escena.children[0].children;
  const base=partes.map(m=>m.position.y);
  const dy=elevacionCabina(2,1,1);
  assert.ok(dy>.16 && dy<.29);
  torso.position.y+=dy;
  mover(1,.42,true,dy);
  partes.forEach((m,i)=>assert.ok(Math.abs(m.position.y-base[i]-dy)<1e-6));
  for(const i of [0,1])assert.ok(elevacionCabina(i,1,1)>.1 && elevacionCabina(i,1,1)<.18);
});

test('G-03 · pausa, cambio de sentido y movimiento reducido',()=>{
  const paso=transicionGravedad;
  const parcial=paso(.4,true,.05);
  assert.ok(parcial>.4 && parcial<.45);
  assert.equal(paso(parcial,false,.05,true),parcial);
  assert.equal(paso(parcial,false,.05),.4);
  assert.equal(paso(.4,true,0,false,true),1);
  assert.equal(paso(.4,false,0,false,true),0);
  assert.equal(paso(.99,true,.06),1);
  assert.equal(paso(.01,false,.06),0);
});
