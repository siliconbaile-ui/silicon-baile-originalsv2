import { observarAudio } from './orbital-sonda.js';
import { SEGMENTO_MS } from './orbital-senal-ensayo.js';

const endpoint = '/api/radio/ensayo';
async function pedir(params, signal) {
  const query = new URLSearchParams(params);
  const res = await fetch(endpoint + (query.size ? '?' + query : ''), {
    cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error('El origen de ensayo no respondió.'), { code: body.code ?? 'ORIGEN_NO_DISPONIBLE' });
  }
  return res;
}

export async function estadoOrbitalEnsayo(signal, fallo) {
  return (await pedir(fallo ? { fallo } : {}, signal)).json();
}

export function leerSegmentoOrbital(sequence, session, signal, fallo) {
  return pedir({ segmento: sequence, sesion: session, ...(fallo && { fallo }) }, signal);
}

export async function sondearOrbital(signal, fallo) {
  const a = await estadoOrbitalEnsayo(signal, fallo);
  const resA = await leerSegmentoOrbital(a.sequence, a.sessionId, signal, fallo);
  await new Promise(resolve => setTimeout(resolve, SEGMENTO_MS + 250));
  const b = await estadoOrbitalEnsayo(signal, fallo);
  const recibido = performance.now();
  const resB = await leerSegmentoOrbital(b.sequence, b.sessionId, signal, fallo);
  return observarAudio(a, resA, b, resB, b.serverTime + Math.round(performance.now() - recibido));
}
