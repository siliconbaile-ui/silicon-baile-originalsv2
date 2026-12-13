import test from 'node:test';
import assert from 'node:assert/strict';
import { ensayoBrie, huella, percibirToma } from '../src/lib/brie-toma.js';

const toma={bytes:3, tipo:'audio/webm', ms:500, hash:await huella(new TextEncoder().encode('abc'))};

test('QA-31 · BRIE separa ausencia, vacío, contradicción y cambio de versión', async ()=>{
  assert.equal(percibirToma(null),'source_unavailable');
  assert.equal(percibirToma({...toma,bytes:0}),'empty_confirmed');
  assert.equal(percibirToma({...toma,tipo:'video/mp4'}),'contradictory');
  assert.equal(percibirToma(toma,{project_id:'otra'}),'stale');
  assert.equal((await ensayoBrie(null,'una idea')).registro,undefined);
  assert.equal((await ensayoBrie(toma,' ')).registro,undefined);
});
test('QA-29/33 · solo se genera un expediente pendiente, sin aprobación automática',async()=>{
  assert.equal(toma.hash,'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const {registro:r}=await ensayoBrie(toma,'Mi idea');
  assert.equal(r.status,'awaiting_approval');
  assert.equal(r.validator_id,'unassigned');
  assert.equal(r.steps.length,6);
  assert.deepEqual(r.steps.slice(3).map(p=>p.status),['pending','blocked','blocked']);
  assert.deepEqual(r.limits.budget,[]);
  assert.deepEqual(r.output_refs,['sha256:'+toma.hash]);
  assert.equal(r.learning_candidate_refs,undefined);
});
test('QA-32 · sin bucles de reintento, duplicados, revisiones vencidas ni cuarto intento',async()=>{
  const uno=(await ensayoBrie(toma,'Mi idea')).registro;
  assert.match((await ensayoBrie(toma,'Mi  idea ',uno)).bloqueo,/Sin cambios/);
  const dos=(await ensayoBrie(toma,'Otra',uno)).registro;
  assert.equal(dos.loop_id,uno.loop_id);
  assert.equal(dos.limits.deadline,uno.limits.deadline);
  assert.match((await ensayoBrie(toma,'Mi idea',dos)).bloqueo,/Sin cambios/);
  assert.match((await ensayoBrie(toma,'Más',dos,Date.parse(uno.limits.deadline))).bloqueo,/Venció/);
  const tres=(await ensayoBrie(toma,'Tercera',dos)).registro;
  assert.equal(tres.steps.length,18);
  assert.match((await ensayoBrie(toma,'Cuarta',tres)).bloqueo,/tres revisiones/);
});
