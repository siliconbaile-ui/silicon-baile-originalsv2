import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3 } from 'three';
import { avanzar, alturaLibre, cercaDe, cota, desembarcar, distanciaCamara, transitable } from '../src/components/silicon/radio/nave/paseo.js';
import { crearTraje } from '../src/components/silicon/radio/nave/traje-orbital.js';

function caminar(p,x,y,decimas) {
  for(let i=0;i<decimas;i++) {
    const d=avanzar(p,x,y,0,.1);
    assert.ok(d<=.2381);
    assert.ok(transitable(p.x,p.z));
  }
}

test('ASC-03 · Recepción → pista → frente de consola. No sube al escenario',()=>{
  const p=desembarcar('recepcion');
  assert.equal(cercaDe(p),null);
  caminar(p,0,1,28);
  assert.equal(cercaDe(p),'esclusa');
  caminar(p,0,1,40);
  assert.equal(cercaDe(p),'mesa');
  assert.ok(p.z>=1.07);
  assert.equal(transitable(0,-2),false);
  assert.equal(transitable(1.1,5.12),false); // Figurante del centro
  assert.equal(transitable(-7.14,7.05),false);
  assert.equal(transitable(-5.1,1.73),false); // Baranda de babor
  assert.equal(transitable(0,16),false);
});

test('ASC-03 · Desde popa hasta el estudio por babor. La pasarela permite el regreso',()=>{
  const p=desembarcar('recepcion');
  caminar(p,-1,0,26);
  caminar(p,0,1,78);
  assert.equal(cercaDe(p),'puente');
  assert.equal(cota(p.x,p.z),3.6);
  assert.ok(p.z>=-3.36);
  caminar(p,1,0,10);
  assert.ok(p.x<=-5.27);
  caminar(p,-1,0,4);
  caminar(p,0,-1,65);
  assert.equal(cota(p.x,p.z),0);
  assert.ok(p.z>=10);
});

test('ASC-03 · Desde Cowork por estribor hasta el mirador. El interior de Mando queda fuera',()=>{
  const p=desembarcar('cowork');
  assert.equal(cota(p.x,p.z),0);
  caminar(p,0,1,90);
  assert.equal(cercaDe(p),'mando');
  assert.equal(cota(p.x,p.z),3.6);
  caminar(p,-1,0,30);
  assert.ok(p.x>=5.27);
  assert.ok(p.z>=-7.91);
  assert.equal(transitable(0,-9.45),false);
  assert.ok(alturaLibre(6,8)<alturaLibre(0,8));
  assert.ok(alturaLibre(6,8)+1.866<3.2);
});

test('ASC-03 · Dirección relativa y diagonal acotada. No hay salto tras una pausa',()=>{
  const a=desembarcar('recepcion');
  const b={...a};
  const c={...a};
  const d1=avanzar(a,1,0,0,.1);
  const d2=avanzar(b,1,1,0,.1);
  assert.ok(Math.abs(d1-d2)<.0001);
  avanzar(c,0,1,-Math.PI/2,60);
  assert.ok(Math.abs(a.x-c.x)<.0001 && Math.abs(a.z-c.z)<.0001);
  assert.equal(avanzar(c,NaN,1,0,.1),0);
  assert.equal(avanzar(c,0,0,0,.1),0);
  assert.ok(distanciaCamara({x:0,z:15.7},0,2.4,4)<.4);
});

test('ASC-03 · Una bota queda apoyada en cada fase del paso. La flotación libera ambas',()=>{
  const {grupo,posar}=crearTraje();
  const caja=new Box3();
  for(let i=0;i<32;i++){
    posar({paso:i*Math.PI/16,marcha:1});
    caja.setFromObject(grupo,true);
    assert.ok(Math.abs(caja.min.y)<.001);
  }
  posar({flotando:1});
  caja.setFromObject(grupo,true);
  assert.ok(caja.min.y>0);
});

test('ASC-05 · el visitante baila sin deslizarse, alterna el apoyo y vuelve a su postura',()=>{
  const {grupo,posar}=crearTraje();
  const caja=new Box3();
  const reposo=caja.setFromObject(grupo,true).clone();
  let izquierda=false,derecha=false;
  for(let i=0;i<48;i++){
    posar({danza:1,reloj:i*Math.PI/24/3.1,ritmo:1});
    caja.setFromObject(grupo,true);
    assert.ok(Math.abs(caja.min.y)<.001);
    izquierda ||= caja.min.x < reposo.min.x-.1;
    derecha ||= caja.max.x > reposo.max.x+.1;
  }
  assert.ok(izquierda && derecha);
  posar();
  assert.deepEqual(caja.setFromObject(grupo,true),reposo);
});
