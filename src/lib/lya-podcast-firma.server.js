const utf8 = new TextEncoder();
const MAX = 65000;
const error = () => new Error('La ficha caducó o no pertenece a esta cuenta. Vuelve a abrir la investigación.');
const aBase64 = bytes => btoa(Array.from(bytes, v => String.fromCharCode(v)).join(''));
const decodificar = valor => Uint8Array.from(atob(valor), c => c.charCodeAt(0));

async function llave(clave) {
  if (!clave) throw error();
  return crypto.subtle.importKey('raw', utf8.encode(clave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

const mensaje = (tipo, usuario, cuerpo) => utf8.encode(JSON.stringify(['siliconbaile:podcast:dev:v1', tipo, usuario, cuerpo]));

export async function firmarFichaLya(tipo, datos, usuario, clave, ahora = Date.now()) {
  if (!usuario || !['lectura', 'guion'].includes(tipo)) throw error();
  const cuerpo = aBase64(utf8.encode(JSON.stringify({ vence: ahora + 60 * 60 * 1000, datos })));
  const firma = await crypto.subtle.sign('HMAC', await llave(clave), mensaje(tipo, usuario, cuerpo));
  const ficha = cuerpo + '.' + aBase64(new Uint8Array(firma));
  if (ficha.length > MAX) throw error();
  return ficha;
}

export async function abrirFichaLya(tipo, ficha, usuario, clave, ahora = Date.now()) {
  try {
    if (!usuario || typeof ficha !== 'string' || ficha.length > MAX) throw error();
    const [cuerpo, firma, extra] = ficha.split('.');
    if (extra !== undefined || !cuerpo || firma?.length !== 44) throw error();
    const bytes = decodificar(firma);
    if (aBase64(bytes) !== firma || !await crypto.subtle.verify('HMAC', await llave(clave), bytes, mensaje(tipo, usuario, cuerpo))) throw error();
    const { vence, datos } = JSON.parse(new TextDecoder().decode(decodificar(cuerpo)));
    if (!Number.isFinite(vence) || ahora >= vence || !datos) throw error();
    return datos;
  } catch { throw error(); }
}

export async function adjuntarLecturaLya(resultado, consulta, usuario, clave) {
  if (!clave || !resultado?.ok) return resultado;
  const fuentes = (resultado.fuentes || []).filter(f => f.extracto && f.url?.length <= 1500).slice(0, 12)
    .map(f => ({ titulo: String(f.titulo || '').slice(0, 220), url: f.url, extracto: f.extracto.slice(0, 500), tipo: String(f.tipo || '').slice(0, 40) }));
  if (!fuentes.length) return resultado;
  const lecturaPodcast = await firmarFichaLya('lectura', { consulta, fuentes }, usuario, clave).catch(() => null);
  return { ...resultado, lecturaPodcast };
}
