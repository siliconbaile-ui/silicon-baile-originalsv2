const MAX_DELAY = 6000;

function pcmWav(buffer) {
  if (buffer.byteLength < 46) return null;
  const view = new DataView(buffer);
  const texto = pos => String.fromCharCode(...new Uint8Array(buffer, pos, 4));
  const rate = view.getUint32(24, true);
  if (texto(0) !== 'RIFF' || texto(8) !== 'WAVE' || texto(12) !== 'fmt ' || texto(36) !== 'data'
    || view.getUint32(4, true) !== buffer.byteLength - 8 || view.getUint32(16, true) !== 16
    || view.getUint16(20, true) !== 1 || view.getUint16(22, true) !== 1 || view.getUint16(34, true) !== 16
    || rate !== 16000 || view.getUint32(40, true) !== rate * 4 || buffer.byteLength !== 44 + rate * 4) return null;
  let energia = 0;
  for (let i = 44; i < buffer.byteLength; i += 2) energia += (view.getInt16(i, true) / 32768) ** 2;
  return Math.sqrt(energia / (rate * 2));
}

async function inspeccionar(estado, res) {
  if (!res.ok || res.headers.get('content-type') !== 'audio/wav') return { decodable: false, sourceMatches: false };
  const body = await res.arrayBuffer();
  const rms = pcmWav(body);
  const digest = await crypto.subtle.digest('SHA-256', body);
  const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  return { decodable: rms !== null, rms, hash, sourceMatches: res.headers.get('x-orbital-session') === estado.sessionId
    && res.headers.get('x-orbital-sequence') === String(estado.sequence)
    && res.headers.get('x-orbital-version') === estado.assetVersionId };
}

export async function observarAudio(primero, resPrimero, segundo, resSegundo, ahora = Date.now()) {
  const [a, b] = await Promise.all([inspeccionar(primero, resPrimero), inspeccionar(segundo, resSegundo)]);
  const decodable = a.decodable && b.decodable;
  const sourceMatches = a.sourceMatches && b.sourceMatches && primero.sessionId === segundo.sessionId;
  const positionAdvanced = segundo.sequence > primero.sequence && segundo.startsAt > primero.startsAt && a.hash !== b.hash;
  const age = ahora - segundo.heartbeat;
  const fresh = Number.isFinite(age) && age >= 0 && age <= MAX_DELAY && segundo.heartbeat > primero.heartbeat;
  const hasAudio = a.rms > 0.005 && b.rms > 0.005;
  return { healthy: decodable && sourceMatches && positionAdvanced && fresh && hasAudio, decodable, sourceMatches,
    positionAdvanced, fresh, hasAudio, sequence: segundo.sequence, observedAt: new Date(ahora).toISOString(),
    source: segundo.source ?? 'ensayo', sessionId: segundo.sessionId, manifestHash: segundo.manifestHash ?? null, digest: b.hash ?? null };
}
