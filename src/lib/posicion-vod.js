function clave(pista) {
  return pista?.kind === 'archivo' && !pista.revision && pista.version
    ? 'siliconbaile:vod:' + pista.id + ':' + pista.version : null;
}

export function posicionGuardada(storage, pista) {
  const key = clave(pista);
  if (!key) return 0;
  try {
    const n = Number(storage.getItem(key));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch { return 0; }
}

export function guardarPosicion(storage, pista, segundos) {
  const key = clave(pista);
  if (!key || !Number.isFinite(segundos)) return;
  try {
    if (segundos <= 0) storage.removeItem(key);
    else storage.setItem(key, String(Math.floor(segundos)));
  } catch { /* Playback remains available without session storage. */ }
}
