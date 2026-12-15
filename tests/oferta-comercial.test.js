import test from 'node:test';
import assert from 'node:assert/strict';
import { nuevaLinea, calcularLinea, resumenSolicitud, paquetes, servicios } from '../src/lib/oferta-comercial.js';
test('La pauta total no se multiplica por cada pieza y producción se cobra separada',()=>{
 const l={...nuevaLinea('avisos'),cantidad:3,precio:'10',produccion:'100'};
 assert.deepEqual(calcularLinea(l),{unidades:80,inserciones:80,minutos:40,pendientes:0,subtotal:1100});
});
test('Precios ausentes no se presentan como gratuitos ni como un total completo',()=>{
 const l=nuevaLinea('podcast');
 assert.equal(calcularLinea(l).pendientes,1);
 assert.equal(resumenSolicitud([l],'CLP').pendientes,1);
 assert.match(resumenSolicitud([l],'CLP').texto,/por cotizar/);
 assert.equal(resumenSolicitud([l],'CLP').subtotal,0);
 const ad=nuevaLinea('avisos');assert.equal(calcularLinea(ad).pendientes,2);
});
test('Una temporada conserva minutos y rechaza cantidades o tarifas inválidas',()=>{
 const l={...nuevaLinea('podcast'),cantidad:4,duracion:25};
 assert.equal(calcularLinea(l).minutos,100);
 for(const cambio of [{cantidad:-1},{cantidad:1.2},{cantidad:''},{duracion:999},{precio:'abc'},{precio:'Infinity'},{precio:'-1'}]){
  assert.ok(calcularLinea({...l,...cambio}).error);
  assert.equal(resumenSolicitud([{...l,...cambio}],'CLP'),null);
 }
 assert.ok(calcularLinea({...nuevaLinea('avisos'),dias:0}).error);
 assert.ok(paquetes.every(p=>servicios.some(s=>s.id===p.id)));
});
test('Piezas creativas se miden por segundos y no por minutos de programa',()=>{
 const l={...nuevaLinea('creativos'),cantidad:2,duracion:60};
 assert.equal(calcularLinea(l).minutos,2);
 assert.match(resumenSolicitud([l],'CLP').texto,/de 60 s/);
});

