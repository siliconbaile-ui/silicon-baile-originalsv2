const BITRATES_MPEG1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BITRATES_MPEG2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const FRECUENCIAS = [44100, 48000, 32000];
const LIMITE_MP3 = 40 * 1024 * 1024;
const invalido = () => new Error('El máster debe contener un MP3 completo de hasta 40 MiB.');

export function medirMp3(entrada) {
  return analizarMp3(entrada).duracion;
}

export function analizarMp3(entrada, paraMontaje = false) {
  const bytes = entrada instanceof Uint8Array ? entrada : new Uint8Array(entrada);
  if (bytes.length < 8 || bytes.length > LIMITE_MP3) throw invalido();
  let inicio = 0;
  let fin = bytes.length;
  if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
    const tamano = bytes.subarray(6, 10);
    if (tamano.length !== 4 || ![2, 3, 4].includes(bytes[3]) || tamano.some(b => b >= 128)) throw invalido();
    const pie = bytes[3] === 4 && (bytes[5] & 16) !== 0 ? 10 : 0;
    inicio = 10 + tamano.reduce((total, b) => total * 128 + b, 0) + pie;
  }
  if (fin >= 128 && bytes[fin - 128] === 0x54 && bytes[fin - 127] === 0x41 && bytes[fin - 126] === 0x47) fin -= 128;

  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let totalMuestras = 0;
  let frecuencia;
  let tramas = 0;
  let canales;
  let inicioAudio = inicio;
  for (let offset = inicio; offset < fin;) {
    if (offset + 4 > fin) throw invalido();
    const cabecera = vista.getUint32(offset);
    const version = (cabecera >>> 19) & 3;
    const capa = (cabecera >>> 17) & 3;
    const base = FRECUENCIAS[(cabecera >>> 10) & 3];
    const bitrate = (version === 3 ? BITRATES_MPEG1 : BITRATES_MPEG2)[(cabecera >>> 12) & 15];
    if ((cabecera >>> 21) !== 0x7ff || version === 1 || capa !== 1 || !base || !bitrate) throw invalido();
    const tasa = base / (version === 3 ? 1 : version === 2 ? 2 : 4);
    const numeroCanales = ((cabecera >>> 6) & 3) === 3 ? 1 : 2;
    if (paraMontaje && (tasa !== 44100 || (canales && canales !== numeroCanales))) throw invalido();
    canales = numeroCanales;
    const longitud = Math.floor((version === 3 ? 144000 : 72000) * bitrate / tasa) + ((cabecera >>> 9) & 1);
    if ((frecuencia && frecuencia !== tasa) || offset + longitud > fin) throw invalido();
    frecuencia = tasa;
    // Un encabezado VBR de una parte truncaría la duración del montaje en algunos reproductores.
    if (paraMontaje && offset === inicio) {
      const xing = offset + 4 + ((cabecera >>> 16) & 1 ? 0 : 2) + (canales === 1 ? 17 : 32);
      if ([0x58696e67, 0x496e666f].includes(vista.getUint32(xing)) || vista.getUint32(offset + 36) === 0x56425249) {
        inicioAudio = offset + longitud;
        offset = inicioAudio;
        continue;
      }
    }
    if (paraMontaje && bitrate !== 128) throw invalido();
    offset += longitud;
    totalMuestras += version === 3 ? 1152 : 576;
    tramas += 1;
  }
  if (tramas < 2) throw invalido();
  return { duracion: totalMuestras / frecuencia, canales, audio: bytes.subarray(inicioAudio, fin) };
}

export function esMasterPodcast(archivo) {
  return archivo?.derechos === 'autorizado' && archivo.mime === 'audio/mpeg'
    && Number.isSafeInteger(archivo.tamano_bytes) && archivo.tamano_bytes > 0
    && Number.isFinite(archivo.duracion_seg) && Math.round(archivo.duracion_seg * 1000) > 0
    && /^[a-f0-9]{64}$/.test(archivo.sha256);
}
