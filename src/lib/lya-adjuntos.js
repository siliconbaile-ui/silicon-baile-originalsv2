import { formatoAdjuntoLya } from './lya-chat.js';

const MAX_XML_DOCX = 768 * 1024;
const NS_WORD = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

async function textoWord(archivo) {
  const { unzipSync } = await import('fflate');
  const contenido = unzipSync(new Uint8Array(await archivo.arrayBuffer()), {
    filter: entrada => {
      if (entrada.name !== 'word/document.xml') return false;
      if (entrada.originalSize > MAX_XML_DOCX) throw new Error('El texto del DOCX supera el tamaño admitido.');
      return true;
    },
  })['word/document.xml'];
  if (!contenido) throw new Error('El DOCX no contiene un documento legible.');
  const xml = new TextDecoder('utf-8', { fatal: true }).decode(contenido);
  if (/<!DOCTYPE/i.test(xml)) throw new Error('El DOCX contiene una definición XML incompatible.');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const parrafos = Array.from(doc.getElementsByTagNameNS(NS_WORD, 'p'));
  return parrafos.map(p => Array.from(p.getElementsByTagNameNS(NS_WORD, '*'))
    .map(nodo => {
      if (nodo.localName === 't') return nodo.textContent;
      if (nodo.localName === 'br') return '\n';
      return nodo.localName === 'tab' ? '\t' : '';
    }).join('')).join('\n');
}

async function textoPlano(archivo) {
  const datos = await archivo.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(datos); }
  catch { throw new Error('Guarda el archivo de texto en UTF-8 y vuelve a adjuntarlo.'); }
}

function frameListo(video, evento, accion, signal) {
  signal.throwIfAborted();
  return new Promise((resolver, rechazar) => {
    const limpiar = () => {
      clearTimeout(timeout);
      signal.removeEventListener('abort', cancelar);
      video.removeEventListener(evento, listo);
      video.removeEventListener('error', fallo);
    };
    const listo = () => { limpiar(); resolver(); };
    const fallo = () => { limpiar(); rechazar(new Error('El navegador no pudo leer este video. Prueba con MP4 o WebM.')); };
    const cancelar = () => { limpiar(); rechazar(signal.reason); };
    const timeout = setTimeout(fallo, 8000);
    video.addEventListener(evento, listo, { once: true });
    video.addEventListener('error', fallo, { once: true });
    signal.addEventListener('abort', cancelar, { once: true });
    try { accion(); } catch { fallo(); }
  });
}

async function fotogramasVideo(archivo, signal) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const url = URL.createObjectURL(archivo);
  try {
    await frameListo(video, 'loadeddata', () => { video.src = url; }, signal);
    const { duration, videoWidth, videoHeight } = video;
    if (!Number.isFinite(duration) || duration <= 0 || !videoWidth || !videoHeight) throw new Error('No se encontró una pista de video legible.');
    const canvas = document.createElement('canvas');
    const ancho = 640;
    const alto = Math.min(540, Math.ceil(ancho * videoHeight / videoWidth)) + 28;
    canvas.width = ancho * 2;
    canvas.height = alto * 2;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#15191e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '16px monospace';
    const escala = Math.min(ancho / videoWidth, (alto - 28) / videoHeight);
    const w = videoWidth * escala;
    const h = videoHeight * escala;
    for (const [i, posicion] of [.05, .35, .65, .95].entries()) {
      const instante = duration * posicion;
      await frameListo(video, 'seeked', () => { video.currentTime = instante; }, signal);
      const x = (i % 2) * ancho;
      const y = Math.floor(i / 2) * alto;
      ctx.drawImage(video, x + (ancho - w) / 2, y + (alto - 28 - h) / 2, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`Fotograma ${i + 1} · ${instante.toFixed(1)} s / ${duration.toFixed(1)} s`, x + 14, y + alto - 8);
    }
    const imagen = await new Promise(resolver => canvas.toBlob(resolver, 'image/jpeg', .86));
    if (!imagen) throw new Error('No se pudieron preparar los fotogramas.');
    signal.throwIfAborted();
    return new File([imagen], archivo.name + '.fotogramas.jpg', { type: 'image/jpeg' });
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function prepararAdjuntoLya(archivo, signal) {
  signal.throwIfAborted();
  const formato = formatoAdjuntoLya(archivo);
  if (formato.modo === 'video') return fotogramasVideo(archivo, signal);
  if (formato.modo === 'nativo') return new File([archivo], archivo.name, { type: formato.mime });
  const texto = formato.modo === 'word' ? await textoWord(archivo) : await textoPlano(archivo);
  signal.throwIfAborted();
  if (!texto.trim()) throw new Error('El archivo no contiene texto legible.');
  return new File([texto], archivo.name.replace(/\.txt$/i, '') + '.txt', { type: 'text/plain' });
}
