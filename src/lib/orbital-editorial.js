import { SEGMENTO_MS } from './orbital-senal-ensayo.js';
import { verificarManifiesto } from './orbital-manifiesto.js';
import { crearWav, PCM_SEGMENT_BYTES } from './orbital-wav.js';

const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' };
function fallo(status, code) { return Response.json({ code }, { status, headers }); }

async function intentar(cargar, ref) {
  try {
    const bytes = await cargar(ref);
    return bytes?.byteLength && bytes.byteLength % PCM_SEGMENT_BYTES === 0 ? bytes : null;
  } catch { return null; }
}

export async function servirOrigenEditorial(sobre, cargar, {
  now = Date.now(), heartbeat = now, segmento = null, session = null, drill = null,
} = {}) {
  if (now - heartbeat > 2 * SEGMENTO_MS || heartbeat > now) return fallo(503, 'ORIGEN_SIN_PULSO');
  const actual = Math.floor(now / SEGMENTO_MS);
  const sequence = segmento === null ? actual : Number(segmento);
  if (segmento !== null && (!/^\d{1,12}$/.test(segmento) || sequence > actual + 1)) return fallo(404, 'SEGMENTO_NO_VISIBLE');
  if (sequence < actual - 5) return fallo(410, 'SEGMENTO_VENCIDO');
  let manifiesto;
  try { manifiesto = await verificarManifiesto(sobre); }
  catch { return fallo(503, 'MANIFIESTO_NO_VALIDADO'); }

  const instante = sequence * SEGMENTO_MS;
  const slot = manifiesto.slots.find(s => Date.parse(s.startsAt) <= instante && instante < Date.parse(s.endsAt));
  if (!slot) return fallo(503, 'FUERA_DE_VENTANA');

  const media = drill ? null : await intentar(cargar, slot.primary);
  const pcm = media ?? (drill === 'all' ? null : await intentar(cargar, slot.standby));
  if (!pcm) return fallo(503, 'SIN_MEDIO_AUTORIZADO');
  const ref = media ? slot.primary : slot.standby;
  const source = media ? 'editorial' : 'contingencia';
  const sessionId = [sobre.hash.slice(0, 16), slot.id, source, ref.sha256.slice(0, 12)].join('-');
  if (session !== null && session !== sessionId) return fallo(409, 'SESION_CAMBIO');
  if (segmento === null) return Response.json({
    stationId: manifiesto.stationId, manifestHash: sobre.hash, policyRevision: manifiesto.policyRevision,
    sessionId, source, sequence, serverTime: now, heartbeat, startsAt: instante, positionMs: now - instante,
    title: ref.title, nextAt: Date.parse(slot.endsAt), assetVersionId: ref.sha256,
  }, { headers });

  const indice = (instante - Date.parse(slot.startsAt)) / SEGMENTO_MS;
  const offset = (indice * PCM_SEGMENT_BYTES) % pcm.byteLength;
  return new Response(crearWav(pcm.subarray(offset, offset + PCM_SEGMENT_BYTES)), {
    headers: { ...headers, 'content-type': 'audio/wav', 'x-orbital-session': sessionId,
      'x-orbital-sequence': String(sequence), 'x-orbital-version': ref.sha256, 'x-orbital-source': source },
  });
}
