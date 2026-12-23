import { secrets } from 'base44:runtime';
import { diaSantiago } from '@/lib/fechas';
import { recorrerOriginales } from './catalogo-eleven.js';

const API = 'https://api.elevenlabs.io';
export const claveElevenLabs = () => secrets.get('ELEVENLABS_API_KEY');

async function el(path, init = {}) {
  const json = typeof init.body === 'string' ? { 'content-type': 'application/json' } : {};
  const res = await fetch(`${API}${path}`, { ...init, headers: { 'xi-api-key': claveElevenLabs(), ...json, ...init.headers } });
  if (!res.ok) {
    const body = await res.text();
    let msg = body.slice(0, 300);
    try { const j = JSON.parse(body); msg = j.detail?.message || j.detail?.[0]?.msg || (typeof j.detail === 'string' ? j.detail : msg); } catch { /* not json */ }
    throw Object.assign(new Error(`ElevenLabs respondió ${res.status}: ${msg}`), { status: 502 });
  }
  return res;
}

export const cuentaElevenLabs = async () => (await el('/v1/user/subscription')).json();

export async function vocesElevenLabs() {
  const { voices = [] } = await (await el('/v2/voices?page_size=100')).json();
  return voices.map(v => ({ id: v.voice_id, nombre: v.name, detalle: [v.labels?.accent, v.labels?.language, v.category].filter(Boolean).join(' · ') }));
}

export async function muestrasMarcelaElevenLabs() {
  const buscar = async path => (await el(path, { signal: AbortSignal.timeout(7000) })).json();
  const resultados = await Promise.allSettled([
    buscar('/v2/voices?search=Marcela&page_size=50'),
    buscar('/v1/shared-voices?search=Marcela&language=es&page_size=50'),
  ]);
  if (resultados.every(r => r.status === 'rejected')) throw new Error('No pudimos consultar las muestras de ElevenLabs.');
  const voces = resultados.flatMap(r => r.status === 'fulfilled' ? r.value?.voices || [] : []);
  const vistas = new Set();
  return voces.flatMap(v => {
    if (!v.voice_id || vistas.has(v.voice_id) || !/\bmarcela\b/i.test(v.name || '')) return [];
    const variantes = v.verified_languages || [];
    const etiqueta = [v.locale, v.accent, v.labels?.locale, v.labels?.accent, v.labels?.descriptive,
      ...variantes.flatMap(a => [a.locale, a.accent])].filter(Boolean).join(' ');
    if (!/\b(?:es[-_]cl|chile\w*)\b/i.test(etiqueta)) return [];
    const muestraChilena = variantes.find(a => /\b(?:es[-_]cl|chile\w*)\b/i.test([a.locale, a.accent].join(' ')))?.preview_url;
    const muestra = muestraChilena || v.preview_url;
    if (typeof muestra !== 'string' || !muestra.startsWith('https://')) return [];
    vistas.add(v.voice_id);
    return [{ id: v.voice_id, nombre: v.name, muestra }];
  }).slice(0, 5);
}

export const vozElevenLabs = async ({ texto, voiceId, modelo }) =>
  (await el(`/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`, { method: 'POST', body: JSON.stringify({ text: texto, model_id: modelo }) })).arrayBuffer();

export const musicaElevenLabs = async ({ prompt, segundos, instrumental, modelo }) =>
  (await el('/v1/music?output_format=mp3_44100_128', { method: 'POST', body: JSON.stringify({ prompt, music_length_ms: segundos * 1000, force_instrumental: instrumental, model_id: modelo }) })).arrayBuffer();

// Audio already generated in the ElevenCreative account: the asset list carries a short-lived download URL.
export async function assetsElevenLabs() {
  return recorrerOriginales(async cursor => (await el('/v1/assets?page_size=100' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''), { signal: AbortSignal.timeout(20000) })).json());
}

// Scribe reads the private original through a short-lived signed URL; nothing is re-uploaded.
export async function transcribirElevenLabs({ url, modelo, terminos }) {
  const form = new FormData();
  form.append('model_id', modelo);
  form.append('cloud_storage_url', url);
  form.append('tag_audio_events', 'false');
  for (const t of terminos) form.append('keyterms', t);
  return (await el('/v1/speech-to-text', { method: 'POST', body: form })).json();
}

export async function usadoMes(e, producto) {
  const { rows } = await e.ConsumoProveedor.aggregate({ query: { mes: diaSantiago().slice(0, 7), producto }, groupBy: 'producto', sum: ['unidades'] });
  return rows[0]?.sum_unidades ?? 0;
}

// Generated audio enters as an original: private file, SHA-256 fingerprint and rights state by account plan.
export async function guardarGenerado(sr, buffer, { titulo, autoria, descripcion, nombre, tier, actor, duracion_seg }) {
  const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].map(b => b.toString(16).padStart(2, '0')).join('');
  const { file_uri } = await sr.integrations.Core.UploadPrivateFile({ file: new File([buffer], nombre, { type: 'audio/mpeg' }) });
  const pagado = tier && tier !== 'free';
  return sr.entities.ArchivoAudio.create({
    titulo, autoria, descripcion, coleccion: 'SiliconBaile Originals · ElevenLabs', file_uri, nombre_original: nombre, mime: 'audio/mpeg', tamano_bytes: buffer.byteLength, sha256, duracion_seg,
    derechos: pagado ? 'autorizado' : 'sin_verificar', en_catalogo: false, importado_por: actor,
    evidencia_derechos: pagado ? `Generado con la cuenta ElevenLabs de SiliconBaile, plan ${tier}, que incluye uso comercial.` : 'Generado en plan gratuito de ElevenLabs: sin licencia comercial. Verificar antes de publicar.',
  });
}

