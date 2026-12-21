import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AudioAnalyzerBridge} from '../src/engine/astra63/AudioAnalyzerBridge.ts';
import {AdaptiveDetail,pixelBudget} from '../src/engine/astra63/SceneDirector.ts';
import {CrowdChoreographer} from '../src/engine/astra63/CrowdChoreographer.ts';
import {HeroPerformers} from '../src/engine/astra63/HeroPerformers.ts';
import {ZeroGravityPhysics} from '../src/engine/astra63/ZeroGravityPhysics.ts';
import {curve} from '../src/engine/astra63/salsa.ts';
import {KinematicRigController} from '../src/engine/astra63/KinematicRigController.ts';

const deck=(bin,gain=1)=>({gain:{gain:{value:gain}},analyser:{fftSize:1024,context:{sampleRate:48000},
  getByteFrequencyData(v){v[bin]=255;}}});

test('RITMO-26 · FFT de ambos canales según sus ganancias. No crea un AudioContext',()=>{
  const a=new AudioAnalyzerBridge(),canales=[deck(1,.5),deck(110,.4)];
  const f=a.update({canales,sonando:true},0,1/60);
  assert.ok(f.subBassEnergy>.49 && f.highEnergy>0);
  canales[0].gain.gain.value=0;
  a.update({canales,sonando:true},1,1/60);
  assert.equal(f.subBassEnergy,0);assert.ok(f.highEnergy>0);
  assert.equal(f.spectrumBands.length,32);
  a.update({canales,sonando:false},2,1/60);
  assert.ok(f.spectrumBands.every(n=>n===0));
});
test('RITMO-26 · detección de pulso, voz, señal opaca y silencio',()=>{
  const a=new AudioAnalyzerBridge(), canales=[deck(1)],v=new HeroPerformers();
  for(let i=0;i<151;i++){
    canales[0].gain.gain.value=i%30===0?1:0;
    a.update({canales,sonando:true},i/60,1/60);
  }
  assert.ok(a.measured && Math.abs(a.frame.bpm-120)<.1);
  v.update(a.frame,.1,true,'duo',.8);
  assert.ok(v.cross>.5 && v.levels[2]>0 && !v.levels[1] && !v.levels[0]);
  a.update({sonando:true,esVoz:true,canales},3,1/60,.8);
  assert.ok(!a.measured && !a.frame.beatImpulse);
  v.update(a.frame,.5,false,'alfi',.8);
  assert.ok(v.listening>.98 && v.levels[1] && !v.levels[0] && !v.levels[2]);
  const antes=a.beats;
  a.update({sonando:true,musica:{getByteFrequencyData(){throw new Error('CORS');}}},4,1/60);
  assert.ok(a.beats>antes && !a.measured && !a.signal);
});
test('CUERPO-26 · captura cíclica, perfiles estables y atención por voz',()=>{
  for(let j=0;j<12;j++)assert.ok(Math.abs(curve(0,j)-curve(15.99999,j))<.01);
  const c=new CrowdChoreographer(32);
  assert.equal(new Set(c.people.map(p=>p.phaseOffset)).size,32);
  const antes=c.pose(2,1,undefined,0,.4,.2).balance;
  assert.ok(Math.abs(c.pose(2,1,undefined,1,.4,.2).balance-.28*antes)<.0001);
  const rig=new KinematicRigController();
  for(let i=0;i<60;i++)rig.pose(i/60,1/60,true,0,false);
  assert.equal(rig.weight,1);
  rig.pose(1,.01,false,0,true);
  assert.ok(rig.weight>.95 && rig.style==='talk_listen');
});
test('CUERPO-26 · despegue, techo, inversión, aterrizaje y modo reducido',()=>{
  const p=new ZeroGravityPhysics();
  for(let i=0;i<48;i++)p.update(true,0,2,i/60,1/60,false);
  assert.ok(p.config.gravityG<.001 && p.altitude>.44);
  for(let i=0;i<120;i++)p.update(true,1,1.1,i/60,1/60,false);
  assert.ok(p.altitude<=1.1 && p.altitude>.95);
  for(let i=0;i<22;i++)p.update(false,0,1.1,i/60,1/60,false);
  assert.ok(p.altitude===0 && p.squash>0);
  p.update(true,0,2,0,.1,true);
  assert.equal(p.altitude,.55);
  p.update(false,0,2,0,.1,true);assert.equal(p.altitude,0);
});
test('LUZ-26 · calidad adaptativa, sin asignaciones de matemáticas 3D en el bucle',()=>{
  const d=new AdaptiveDetail();
  assert.equal(pixelBudget(390,844,3),1.5);
  assert.equal(pixelBudget(1200,720,3),2);
  for(let i=0;i<60;i++)d.sample(27);
  assert.ok(d.scale<.84);
  for(let i=0;i<390;i++)d.sample(16);
  assert.equal(d.scale,1);
  const root='src/components/silicon/radio/nave/';
  for(const [file,start,end] of [['salon-3d.js','function pintar(ahora)','const observer'],['traje-orbital.js','function posar(','  posar();'],['figuracion.js','return function posar(','return flotantes;']]){
    const text=readFileSync(root+file,'utf8').split(start)[1].split(end)[0];
    assert.doesNotMatch(text,/new (T\.)?(Vector3|Quaternion|Matrix4)\(/);
  }
});
