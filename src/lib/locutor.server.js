import { ahoraChile, programaEn } from '@/lib/radio-constantes';

const corta = (t, n) => { const s = (t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };

export const configLocutor = async sr => (await sr.entities.LocutorConfig.list('-updated_date', 1))[0] ?? null;

// The voice-over is written only from published editorial data: the current program in Chile and the track it introduces.
export function textoLocucion(programas, archivo, date = new Date()) {
  const { minuto } = ahoraChile(date);
  const hora = minuto % 1440;
  const saludo = hora < 720 ? 'Buenos días' : hora < 1200 ? 'Buenas tardes' : 'Buenas noches';
  const p = programaEn(programas, minuto);
  const partes = [`${saludo}. Esto es Orbital Radio, de SiliconBaile Originals.`];
  if (p) {
    partes.push(`Estás en ${p.nombre}${p.conduccion ? `, con ${p.conduccion}` : ''}.`);
    if (p.descripcion) partes.push(corta(p.descripcion, 160).replace(/[^.…!?]$/, '$&.'));
  }
  partes.push(`A continuación: ${archivo.titulo}${archivo.autoria ? `, de ${archivo.autoria}` : ''}.`);
  return { texto: partes.join(' '), programa_id: p?.id ?? '' };
}

export const huella = async texto => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)))].map(b => b.toString(16).padStart(2, '0')).join('');