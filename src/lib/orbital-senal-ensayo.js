export const SEGMENTO_MS = 2000;
export const FRECUENCIA_PCM = 16000;
const MUESTRAS = FRECUENCIA_PCM * SEGMENTO_MS / 1000;
const TONOS = [330, 440, 550, 385, 480, 605];
const SESION = 'orbital-ensayo-utc-v1';
const NO_CACHE = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' };

export function estadoEnsayo(now = Date.now(), heartbeat = now) {
  const sequence = Math.floor(now / SEGMENTO_MS);
  const slot = Math.floor(sequence / 12);
  return { stationId: 'orbital', sessionId: SESION, sequence, serverTime: now, heartbeat,
    startsAt: sequence * SEGMENTO_MS, positionMs: now - sequence * SEGMENTO_MS,
    title: slot % 2 === 0 ? 'Órbita A · ensayo' : 'Órbita B · ensayo',
    nextAt: (slot + 1) * 12 * SEGMENTO_MS,
    assetVersionId: 'tonos-pcm-v1-' + (sequence % TONOS.length) };
}

function escribirTexto(vista, pos, texto) {
  for (const [i, letra] of Array.from(texto).entries()) vista.setUint8(pos + i, letra.charCodeAt(0));
}

function segmentoWav(sequence) {
  const bytes = new ArrayBuffer(44 + 2 * MUESTRAS);
  const view = new DataView(bytes);
  escribirTexto(view, 0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  escribirTexto(view, 8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, FRECUENCIA_PCM, true);
  view.setUint32(28, FRECUENCIA_PCM * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  escribirTexto(view, 36, 'data');
  view.setUint32(40, 2 * MUESTRAS, true);
  const frecuencia = TONOS[sequence % TONOS.length];
  for (let i = 0; i < MUESTRAS; i += 1) {
    const envelope = Math.min(1, i / 480, (MUESTRAS - 1 - i) / 480);
    const onda = Math.sin(2 * Math.PI * frecuencia * i / FRECUENCIA_PCM);
    view.setInt16(44 + 2 * i, Math.round(4400 * envelope * onda), true);
  }
  return bytes;
}

export function respuestaEnsayo(segmento, now = Date.now(), heartbeat = now) {
  if (now - heartbeat > 2 * SEGMENTO_MS || heartbeat > now) return new Response('Origen de ensayo sin respuesta', { status: 503, headers: NO_CACHE });
  const estado = estadoEnsayo(now, heartbeat);
  if (segmento === null) return Response.json(estado, { headers: NO_CACHE });
  const sequence = Number(segmento);
  if (!/^\d{1,12}$/.test(segmento) || sequence > estado.sequence + 1) return new Response(null, { status: 404, headers: NO_CACHE });
  if (sequence < estado.sequence - 5) return new Response(null, { status: 410, headers: NO_CACHE });
  return new Response(segmentoWav(sequence), { headers: { ...NO_CACHE, 'content-type': 'audio/wav',
    'x-orbital-session': SESION, 'x-orbital-sequence': String(sequence),
    'x-orbital-version': estadoEnsayo(sequence * SEGMENTO_MS).assetVersionId } });
}
