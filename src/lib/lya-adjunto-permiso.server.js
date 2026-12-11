const ID_CONVERSACION = /^conv_[a-z0-9_-]{6,100}$/i;
const SEGUNDOS_URL = 15 * 60;
const encoder = new TextEncoder();
const datosFirma = (usuario, alcance, cuerpo) => encoder.encode(JSON.stringify(['siliconbaile:lya:adjunto:v1', usuario, alcance, cuerpo]));
const claveFirma = clave => crypto.subtle.importKey('raw', encoder.encode(clave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const aHex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');

export async function emitirPermisoAdjuntoLya({ url, usuario, alcance, clave, duracion, ahora = Date.now() }) {
  if (!clave) return null;
  const id = new URL(url).searchParams.get('conversation_id');
  if (!ID_CONVERSACION.test(id ?? '')) return null;
  const vence = Math.floor(ahora / 1000) + duracion + SEGUNDOS_URL;
  const cuerpo = [id, vence].join('.');
  const firma = await crypto.subtle.sign('HMAC', await claveFirma(clave), datosFirma(usuario, alcance, cuerpo));
  return { id, permiso: [cuerpo, aHex(firma)].join('.') };
}

export async function verificarPermisoAdjuntoLya({ permiso, usuario, alcance, clave, ahora = Date.now() }) {
  if (!clave || typeof permiso !== 'string' || permiso.length > 200) return null;
  const [id, vence, firma, sobrante] = permiso.split('.');
  if (sobrante !== undefined || !ID_CONVERSACION.test(id) || !/^\d{10}$/.test(vence)
    || Number(vence) <= Math.floor(ahora / 1000) || !/^[0-9a-f]{64}$/.test(firma)) return null;
  const bytes = Uint8Array.from(firma.match(/../g), par => parseInt(par, 16));
  const valido = await crypto.subtle.verify('HMAC', await claveFirma(clave), bytes, datosFirma(usuario, alcance, [id, vence].join('.')));
  return valido ? id : null;
}
