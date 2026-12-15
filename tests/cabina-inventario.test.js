import test from 'node:test';
import assert from 'node:assert/strict';
import { resolverEnsayo, esAgenteCabina } from '../src/lib/duo-ensayo.server.js';
import { transcribir } from '../src/lib/acta-consentimiento.js';

test('Otro espacio Grant no habilita la cabina ni obtiene el listado de perfiles',async()=>{
  for(const tier of ['creator','startup_grant']){
    const r=await resolverEnsayo(()=>assert.fail('Consulta inesperada'),{workspace_id:'otro',subscription:{tier}});
    assert.deepEqual(r,{estado:'workspace'});
  }
  assert.equal(await esAgenteCabina('perfil-distinto'),false);
});

test('El acta solo reparte las voces si hay marcas explícitas del agente',()=>{
  const agente=texto=>({quien:'agente',texto});
  const fragmento='Hola. <alfi>Yo soy Alfi.</alfi> Seguimos.';
  assert.equal(transcribir([agente(fragmento),{quien:'tu',texto:'<alfi>hola</alfi>'}],true),
    'Lya: Hola.\nAlfi: Yo soy Alfi.\nLya: Seguimos.\nParticipante: <alfi>hola</alfi>');
  assert.equal(transcribir([agente('Hola')],true),'Dúo: Hola');
  assert.equal(transcribir([agente('Hola')]),'Lya: Hola');
  assert.equal(transcribir([agente('<alfi>Hola')],true),'Dúo: <alfi>Hola');
});
