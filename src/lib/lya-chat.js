export const MAX_LYA_CARACTERES = 20_000;
export const MAX_LYA_ARCHIVOS_TURNO = 3;
export const MAX_LYA_ARCHIVOS_LLAMADA = 6;
const MAX_ADJUNTO = 8 * 1024 * 1024;
const MAX_VIDEO = 24 * 1024 * 1024;
const MAX_TEXTO = 512 * 1024;

const formatos = {
  pdf: { modo: 'nativo', mime: 'application/pdf' },
  png: { modo: 'nativo', mime: 'image/png' },
  jpg: { modo: 'nativo', mime: 'image/jpeg' },
  jpeg: { modo: 'nativo', mime: 'image/jpeg' },
  webp: { modo: 'nativo', mime: 'image/webp' },
  md: { modo: 'texto' }, markdown: { modo: 'texto' }, txt: { modo: 'texto' },
  csv: { modo: 'texto' }, json: { modo: 'texto' }, vtt: { modo: 'texto' }, srt: { modo: 'texto' },
  docx: { modo: 'word' },
  mp4: { modo: 'video' }, webm: { modo: 'video' }, mov: { modo: 'video' },
};

export const ACEPTA_ADJUNTOS_LYA = Object.keys(formatos).map(ext => '.' + ext).join(',');
export const caracteresLya = texto => Array.from(texto).length;
const ID_PROVEEDOR = /^[a-z0-9_-]{1,128}$/i;

export function formatoAdjuntoLya(archivo) {
  const nombre = archivo.name;
  const ext = nombre.toLowerCase().split('.').at(-1);
  const formato = nombre.includes('.') && Object.hasOwn(formatos, ext) ? formatos[ext] : null;
  if (!formato) throw new Error('Formato incompatible. Usa PDF, imagen, Markdown, DOCX, texto, subtítulos o video MP4, MOV o WebM.');
  const limite = formato.modo === 'video' ? MAX_VIDEO : formato.modo === 'texto' ? MAX_TEXTO : MAX_ADJUNTO;
  if (!archivo.size || archivo.size > limite) {
    const maximo = formato.modo === 'texto' ? '512 KB' : formato.modo === 'video' ? '24 MB' : '8 MB';
    throw new Error(archivo.size ? `El archivo supera el límite de ${maximo}.` : 'El archivo está vacío.');
  }
  return formato;
}

export function turnoLya(texto, ids = []) {
  if (caracteresLya(texto) > MAX_LYA_CARACTERES) throw new Error('El mensaje admite hasta 20.000 caracteres.');
  if (ids.length > MAX_LYA_ARCHIVOS_TURNO || ids.some(id => typeof id !== 'string' || !ID_PROVEEDOR.test(id))) {
    throw new Error('No se pudieron vincular los archivos a esta llamada.');
  }
  if (!texto.trim() && !ids.length) throw new Error('Escribe un mensaje o adjunta un archivo.');
  if (!ids.length) return { type: 'user_message', text: texto };
  const files = ids.map(file_id => ({ type: 'file_input', file_id }));
  return {
    type: 'multimodal_message', files, file: files[0],
    text: { type: 'user_message', text: texto.trim() ? texto : 'Revisa los adjuntos de este turno y dime qué información reconoces.' },
  };
}

export async function cargarAdjuntoLya(conversacion, archivo, { signal, fetcher = fetch } = {}) {
  if (typeof conversacion !== 'string' || !ID_PROVEEDOR.test(conversacion)) throw new Error('La sesión de Lya aún no está lista.');
  const datos = new FormData();
  datos.append('file', archivo);
  let respuesta;
  try {
    respuesta = await fetcher(`https://api.elevenlabs.io/v1/convai/conversations/${conversacion}/files`, {
      method: 'POST', body: datos, signal, credentials: 'omit', redirect: 'error',
    });
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof TypeError) throw new Error('No se pudo conectar con ElevenLabs para cargar el archivo.');
    throw error;
  }
  if (!respuesta.ok) {
    if (respuesta.status === 413 || respuesta.status === 422) throw new Error('ElevenLabs rechazó el archivo por tamaño o formato.');
    throw new Error('ElevenLabs no pudo adjuntar el archivo a esta llamada.');
  }
  const { file_id: id } = await respuesta.json();
  if (typeof id !== 'string' || !ID_PROVEEDOR.test(id)) throw new Error('ElevenLabs no confirmó el archivo.');
  return id;
}
