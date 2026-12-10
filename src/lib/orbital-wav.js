export const PCM_RATE = 16_000;
export const PCM_SEGMENT_BYTES = PCM_RATE * 2 * 2;
export const WAV_HEADER_BYTES = 44;
export const LIMITE_MASTER_BYTES = 4_000_000;

const ascii = (view, pos, text) => {
  for (let i = 0; i < text.length; i += 1) view.setUint8(pos + i, text.charCodeAt(i));
};

export function crearWav(pcm) {
  const bytes = new Uint8Array(WAV_HEADER_BYTES + pcm.byteLength);
  const view = new DataView(bytes.buffer);
  ascii(view, 0, 'RIFF');
  view.setUint32(4, bytes.byteLength - 8, true);
  ascii(view, 8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, PCM_RATE, true);
  view.setUint32(28, PCM_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  ascii(view, 36, 'data');
  view.setUint32(40, pcm.byteLength, true);
  bytes.set(pcm, WAV_HEADER_BYTES);
  return bytes;
}

export function verificarWav(bytes) {
  if (bytes.byteLength <= WAV_HEADER_BYTES || bytes.byteLength > LIMITE_MASTER_BYTES) return null;
  const pcm = bytes.subarray(WAV_HEADER_BYTES);
  if (pcm.byteLength % PCM_SEGMENT_BYTES !== 0) return null;
  const canonico = crearWav(pcm);
  return bytes.subarray(0, WAV_HEADER_BYTES).every((n, i) => n === canonico[i]) ? pcm : null;
}
