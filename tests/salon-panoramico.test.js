import test from 'node:test';
import assert from 'node:assert/strict';
import { planos, actividadVocal } from '../src/components/silicon/radio/nave/planos.js';

test('SB-S4-01/02/03 · doce planos públicos, sin entrar al mando ni cruzar la mesa', () => {
  assert.equal(Object.values(planos).flat().length,12);
  for(const [nombre,camara,foco] of Object.values(planos).flat()) {
    assert.ok(Math.hypot(...camara.map((v,i)=>v-foco[i]))>1.5,nombre);
    assert.ok(camara[2]>-6.5 && camara[1]>1.6 && camara[1]<8,nombre);
  }
  for(const [,camara] of planos.puente) {
    assert.ok(camara[0]<-4.8 && camara[1]>4.6 && camara[2]>-4);
  }
  const [,ojoDJ,mesaDJ]=planos.mesa[2];
  assert.ok(ojoDJ[2]<-2.58 && mesaDJ[2]>-2 && ojoDJ[1]>mesaDJ[1]);
  assert.ok(planos.mando[2][1][2]>14 && planos.mando[2][2][2]<0);
  assert.ok(planos.esclusa[2][2][2]>planos.esclusa[2][1][2]);
  assert.ok(planos.mando[1][2][2]>0);
});

test('SB-S4-04 · el dúo no atribuye un canal mezclado a la boca de Lya o Alfi', () => {
  const base={voz:'duo',habla:true,nivel:()=>.15};
  assert.deepEqual(actividadVocal(base),{lya:0,alfi:0,grupo:.75});
  assert.deepEqual(actividadVocal({...base,voz:'lya'}),{lya:.75,alfi:0,grupo:0});
  assert.deepEqual(actividadVocal({...base,voz:'alfi',nivel:()=>2}),{lya:0,alfi:1,grupo:0});
  for(const cambio of [{habla:false},{quieto:true},{voz:'otro'},{nivel:()=>NaN},{nivel:()=>-1}]){
    assert.deepEqual(actividadVocal({...base,...cambio}),{lya:0,alfi:0,grupo:0});
  }
});
