import {test} from 'node:test';
import assert from 'node:assert/strict';
import { destinos, flightSeconds, itinerary, avance } from '../src/components/silicon/radio/nave/ascenso/boardingIntent.js';

test('ASC-01 · entrada escénica solo por cápsula válida',()=>{
  assert.deepEqual(destinos,{red:'recepcion',blue:'cowork'});
  for(const id of ['mando','__proto__','login','',null])assert.equal(avance(id,0,250),null);
});

test('ASC-02 · una sola transferencia y cinco etapas por ambas rutas',()=>{
  for(const id of Object.keys(destinos)){
    const fases=new Set();
    let p=0;
    for(let i=0;i<flightSeconds[id]*60;i++){
      fases.add(itinerary(p).leg);
      p=avance(id,p,1000/60);
    }
    assert.ok(p>.9999);
    assert.deepEqual([...fases],[0,1,2,3,4]);
    assert.equal(avance(id,p,100),1);
    assert.equal(avance(id,.3,-10),.3);
    assert.ok(avance(id,.3,20000)<.32);
  }
  assert.deepEqual(itinerary(.515),{leg:2,fade:1,second:true,segment:0});
  assert.equal(itinerary(1).segment,1);
});
