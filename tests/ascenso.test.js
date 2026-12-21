import {test} from 'node:test';
import assert from 'node:assert/strict';
import { destinos, flightSeconds, itinerary, avance, calidadVuelo } from '../src/components/silicon/radio/nave/ascenso/boardingIntent.js';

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

test('ASC-03 · el vuelo a 1–3 FPS conserva cinco etapas y la duración visible',()=>{
  for (const id of Object.keys(destinos)) {
    for (const fps of [1, 2, 3]) {
      let p = 0, traspasos = 0;
      const fases = new Set([0]);
      for (let i = 0; i < flightSeconds[id] * fps; i++) {
        const previo = itinerary(p);
        p = avance(id, p, 1000 / fps);
        const actual = itinerary(p);
        fases.add(actual.leg);
        if (!previo.second && actual.second) traspasos++;
      }
      assert.deepEqual([...fases], [0, 1, 2, 3, 4]);
      assert.equal(traspasos, 1);
      assert.ok(p > .9999);
      assert.equal(avance(id,p,1000),1);
    }
  }
});

test('ASC-04 · una pausa larga o inválida no salta el viaje',()=>{
  for (const id of Object.keys(destinos)) {
    for (const delta of [0, -10, NaN, Infinity]) assert.equal(avance(id,.4,delta),.4);
    assert.equal(avance(id,.4,30000),avance(id,.4,250));
  }
});

test('ASC-05 · resolución adaptativa solo ante lentitud sostenida y limitada por vuelo',()=>{
  const ajustar = calidadVuelo();
  for (const dt of [400,16,90,90,90,90,30001,90,90,90,90]) assert.equal(ajustar(dt),null);
  assert.equal(ajustar(90),.75);
  for (let i=0;i<4;i++) assert.equal(ajustar(130),null);
  assert.equal(ajustar(130),.5);
  for (let i=0;i<10;i++) assert.equal(ajustar(120),null);
  assert.equal(calidadVuelo()(90),null);
});
