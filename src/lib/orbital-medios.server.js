import { REFERENCIA_MANIFIESTO, shaOrbital } from './orbital-manifiesto.js';
import { LIMITE_MASTER_BYTES, verificarWav } from './orbital-wav.js';

const cachePcm = new Map();

export async function manifiestoDePrueba(e) {
  const [registro] = await e.EventoEstacion.filter({
    tipo: 'mantenimiento', estado: 'registrada', referencia: REFERENCIA_MANIFIESTO,
  }, '-created_date', 1, 0, ['detalle']);
  if (!registro?.detalle || registro.detalle.length > 65_536) return null;
  try { return JSON.parse(registro.detalle); }
  catch { return null; }
}

async function autorizado(e, ref) {
  const a = await e.ArchivoAudio.get(ref.id).catch(err => { if (err.status === 404) return null; throw err; });
  return a?.derechos === 'autorizado' && a.sha256 === ref.sha256 ? a : null;
}

async function obtenerPcm(sr, a) {
  const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: a.file_uri, expires_in: 120 });
  const res = await fetch(signed_url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok || !res.body) return null;
  const reader = res.body.getReader();
  const bytes = new Uint8Array(a.tamano_bytes);
  let cursor = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (cursor + value.byteLength > bytes.length) { await reader.cancel(); return null; }
    bytes.set(value, cursor);
    cursor += value.byteLength;
  }
  if (cursor !== bytes.length || await shaOrbital(bytes) !== a.sha256) return null;
  return verificarWav(bytes);
}

export async function leerMedioOrbital(sr, ref) {
  const a = await autorizado(sr.entities, ref);
  if (ref.original && !await autorizado(sr.entities, ref.original)) return null;
  if (!a?.file_uri || a.mime !== 'audio/wav' || !Number.isInteger(a.tamano_bytes)
    || a.tamano_bytes < 44 || a.tamano_bytes > LIMITE_MASTER_BYTES) return null;

  // Recheck rights before serving cached bytes. The storage URI never leaves the Worker.
  const clave = a.id + ':' + a.sha256;
  if (!cachePcm.has(clave)) {
    if (cachePcm.size >= 4) cachePcm.delete(cachePcm.keys().next().value);
    const lectura = obtenerPcm(sr, a).catch(() => null);
    cachePcm.set(clave, lectura);
    lectura.then(pcm => { if (!pcm && cachePcm.get(clave) === lectura) cachePcm.delete(clave); });
  }
  return cachePcm.get(clave);
}
