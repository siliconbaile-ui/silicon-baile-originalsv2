import { analizarMp3 } from './podcast-master.js';

export const MODELO_BLOQUE = 'eleven_multilingual_v2';
export const FORMATO_BLOQUE = 'mp3_44100_128';
export const MAX_MP3 = 40 * 1024 * 1024;

export function separarGuion(guion = '') {
  return guion.split(/\r\n?|\n/).map(linea => linea.trim()).filter(Boolean).map((linea, indice) => {
    const prefijo = /^([AB])\s*:\s*/i.exec(linea);
    const voz = prefijo ? prefijo[1].toUpperCase() : indice % 2 === 0 ? 'A' : 'B';
    return { indice, texto: linea.slice(prefijo?.[0].length || 0).trim(), voz };
  });
}

export async function huellaPodcast(datos) {
  const bytes = datos instanceof Uint8Array ? datos : new TextEncoder().encode(JSON.stringify(datos));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, b => b.toString(16).padStart(2, '0')).join('');
}

export async function prepararPlanPodcast(capitulo, voces) {
  if (voces.length !== 2 || voces[0] === voces[1]) throw new Error('Elige dos voces distintas.');
  const guion = capitulo.guion || '';
  const frases = separarGuion(guion);
  if (guion.length > 20000 || frases.length < 2 || frases.length > 200) throw new Error('Guarda entre 2 y 200 frases y hasta 20.000 caracteres.');
  if (frases.some(f => !f.texto || f.texto.length > 2000)) throw new Error('Cada frase debe tener entre 1 y 2.000 caracteres.');
  if (new Set(frases.map(f => f.voz)).size !== 2) throw new Error('Incluye al menos una frase para cada voz.');
  // El índice y la revisión pertenecen al montaje. Mover una frase idéntica no exige sintetizarla de nuevo.
  const bloques = await Promise.all(frases.map(async f => ({
    ...f, huella: await huellaPodcast(['podcast-v1', capitulo.id, capitulo.owner_id, MODELO_BLOQUE,
      FORMATO_BLOQUE, 'es', voces[f.voz === 'A' ? 0 : 1], f.texto]),
  })));
  const plan = await huellaPodcast([capitulo.updated_date, voces, bloques.map(b => b.huella)]);
  return { plan, bloques };
}

export function estadoPlanPodcast(plan, estados, restantes) {
  const nuevos = new Set();
  let caracteres = 0;
  const bloques = plan.bloques.map(b => {
    const estado = estados.get(b.huella)?.estado || 'pendiente';
    if (estado === 'pendiente' && !nuevos.has(b.huella)) {
      nuevos.add(b.huella);
      caracteres += b.texto.length;
    }
    return { ...b, estado };
  });
  return { plan: plan.plan, bloques, caracteres, restantes };
}

export function ensamblarPodcast(partes) {
  let total = 0, canales;
  const frames = partes.map(parte => {
    const pista = analizarMp3(parte, true);
    total += pista.audio.length;
    if (total > MAX_MP3 || canales && canales !== pista.canales) throw new Error('El montaje supera 40 MiB o mezcla canales incompatibles.');
    canales = pista.canales;
    return pista.audio;
  });
  const audio = new Uint8Array(total);
  let pos = 0;
  for (const frame of frames) {
    audio.set(frame, pos);
    pos += frame.length;
  }
  return audio;
}
