import { readFile } from 'node:fs/promises';

const PLAZO = 72 * 3600_000;
const MAX_GAP = 65_000;
const args = process.argv.slice(2);
const soloArranque = args[0] === '--arranque';
const [primero, segundo] = soloArranque ? args.slice(1) : args;

async function leer(path) {
  const r = JSON.parse(await readFile(path, 'utf8'));
  if (r.version !== 2 || !Array.isArray(r.samples) || !r.manifestHash || !Number.isFinite(r.started)
    || !Number.isFinite(r.windowStart) || r.windowEnd - r.windowStart !== PLAZO) throw Error('Registro inválido');
  return r;
}
function faltantes(r, inicio, fin) {
  let anterior = inicio;
  let huecos = 0;
  for (const s of r.samples.filter(x => x.at >= inicio && x.at <= fin).sort((a,b) => a.at - b.at)) {
    if (s.at - anterior > MAX_GAP) huecos += 1;
    anterior = s.at;
  }
  return huecos + Number(fin - anterior > MAX_GAP);
}
try {
  if (!primero || !segundo) throw Error('Indica los dos JSON que exportaron redes distintas.');
  const [a, b] = await Promise.all([leer(primero), leer(segundo)]);
  if (a.id === b.id || a.red === b.red || a.manifestHash !== b.manifestHash) throw Error('Se requieren dos capturas de redes distintas con el mismo manifiesto');
  if (a.windowStart !== b.windowStart) throw Error('Ambos registros deben usar el mismo inicio UTC');
  const inicio = a.windowStart;
  const fin = Math.min(a.windowEnd, a.ended ?? Date.now(), b.ended ?? Date.now());
  const grupos = new Map(a.samples.filter(s => s.healthy && s.at >= inicio && s.at <= fin).map(s => [s.sequence, s]));
  const comparables = b.samples.filter(s => s.healthy && s.at >= inicio && s.at <= fin && grupos.has(s.sequence));
  const coinciden = comparables.filter(s => { const otra = grupos.get(s.sequence); return s.sessionId === otra.sessionId && s.digest === otra.digest; }).length;
  const huecos = faltantes(a, inicio, fin) + faltantes(b, inicio, fin);
  const fallos = [...a.samples, ...b.samples].filter(s => s.at >= inicio && s.at <= fin && !s.healthy).length;
  const inicioEnAmbas = [a, b].every(r => r.started <= inicio
    && r.samples.some(s => s.healthy && s.at >= inicio && s.at <= Math.min(fin, inicio + MAX_GAP)));
  const arranqueVerificado = inicioEnAmbas && comparables.some(s => {
    const otra = grupos.get(s.sequence);
    return s.at <= inicio + 300_000 && otra.at <= inicio + 300_000
      && s.sessionId === otra.sessionId && s.digest === otra.digest;
  }) && coinciden === comparables.length;
  const completo = a.started <= inicio && b.started <= inicio && fin - inicio >= PLAZO
    && !huecos && !fallos && coinciden >= 10 && coinciden === comparables.length;
  console.log(JSON.stringify({ horasEnComun: Math.max(0, fin-inicio)/3600_000, huecos, fallos, coinciden,
    comparables:comparables.length, arranqueVerificado, evidenciaCompleta:completo, redesDeclaradas:[a.red,b.red] }, null, 2));
  process.exitCode = (soloArranque ? arranqueVerificado : completo) ? 0 : 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
