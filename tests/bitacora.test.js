import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agregarNota, etapas, etapaDe, guion, leerPosicion, parlamentos } from '../src/lib/bitacora.js';
import { prepararPlanPodcast } from '../src/lib/podcast-bloques.js';

test('Bitácora · cada parlamento conserva su voz y su escena en el estudio', async () => {
  assert.deepEqual(parlamentos.map((_,i) => etapas[etapaDe(i)].id),
    ['cabina','cabina','luna','luna','saturno','saturno','saturno','voyager','voyager','voyager','voyager']);
  const plan = await prepararPlanPodcast({ id: 'qa', owner_id: 'qa', guion }, ['vozA', 'vozB']);
  assert.deepEqual(plan.bloques.map(b => b.voz), ['A','B','A','B','B','A','B','A','B','A','B']);
  for (const bloque of plan.bloques) assert.equal(bloque.texto, parlamentos[bloque.indice].texto);
  const corregido = await prepararPlanPodcast({ id: 'qa', owner_id: 'qa', guion: guion.replace('oídos para imaginar', 'oídos para pensar en') }, ['vozA', 'vozB']);
  assert.deepEqual(corregido.bloques.filter((b,i) => b.huella !== plan.bloques[i].huella).map(b => b.indice), [6]);
});

test('Bitácora · solo intervenciones propias elegidas, idempotentes y sin adjuntos', () => {
  const m = { quien: 'tu', texto: '   Pausa   después de la Luna.' };
  const primera = agregarNota('', m);
  assert.equal(primera, 'Pausa después de la Luna.');
  assert.equal(agregarNota(primera, m), primera);
  assert.throws(() => agregarNota(primera, { ...m, quien: 'agente' }));
  assert.throws(() => agregarNota(primera, { ...m, archivos: ['privado.pdf'] }));
  assert.throws(() => agregarNota('x'.repeat(1199), m));
});

test('Bitácora · restaurar una posición inválida vuelve a la cabina', () => {
  for (const cadena of ['NaN','-1','99','3.4','null']) assert.equal(leerPosicion(cadena), 0);
  assert.equal(leerPosicion('10'), 10);
});
