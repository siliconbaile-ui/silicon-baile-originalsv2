import { setTimeout as esperar } from 'node:timers/promises';
import { observarAudio } from '../src/lib/orbital-sonda.js';
import { SEGMENTO_MS } from '../src/lib/orbital-senal-ensayo.js';

const url = new URL(process.argv[2] ?? 'http://127.0.0.1:8797/orbital');
async function get(target) {
  const res = await fetch(target, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw Error('El origen respondió HTTP ' + res.status);
  return res;
}
async function leer() {
  const estado = await (await get(url)).json();
  const segmento = new URL(url);
  segmento.searchParams.set('segmento', estado.sequence);
  if (estado.manifestHash) segmento.searchParams.set('sesion', estado.sessionId);
  return [estado, await get(segmento)];
}
try {
  const a = await leer();
  await esperar(SEGMENTO_MS + 250);
  const b = await leer();
  const resultado = await observarAudio(...a, ...b);
  console.log(JSON.stringify(resultado));
  process.exitCode = resultado.healthy ? 0 : 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
