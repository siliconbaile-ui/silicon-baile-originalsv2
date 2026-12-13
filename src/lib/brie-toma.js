// Orquestación local y determinista. No admite aprobación ni efectos remotos.
const fases = ['perception', 'understanding', 'production', 'validation', 'consolidation', 'evolution'];
const sha = /^[a-f0-9]{64}$/;
const motivos = {
  empty_confirmed: 'La grabación terminó sin audio.',
  source_unavailable: 'No se pudo leer la toma.',
  stale: 'Cambió la versión de la toma.',
  contradictory: 'La evidencia no corresponde al audio.',
};

export async function huella(bytes) {
  const digest = await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2,'0')).join('');
}

export function percibirToma(toma, previa) {
  if (!toma || toma.error) return 'source_unavailable';
  if (toma.bytes === 0) return 'empty_confirmed';
  if (!Number.isSafeInteger(toma.bytes) || toma.bytes < 1 || !sha.test(toma.hash) ||
    !/^audio\//.test(toma.tipo) || !Number.isFinite(toma.ms) || toma.ms <= 0) return 'contradictory';
  if (previa && previa.project_id !== 'toma-' + toma.hash) return 'stale';
  return 'retrieved';
}

export async function ensayoBrie(toma, asunto, previa = null, ahora = Date.now()) {
  const fuente = percibirToma(toma,previa);
  const objetivo = asunto.trim().replace(/\s+/g,' ').normalize('NFC');
  if (fuente !== 'retrieved') return { fuente, bloqueo: motivos[fuente] };
  if (!objetivo || objetivo.length > 320) return { fuente, bloqueo: 'Describe el objetivo en 1 a 320 caracteres.' };
  const version = await huella(new TextEncoder().encode(JSON.stringify([1,toma.hash,objetivo])));
  const limites = previa?.limits || { max_iterations: 3, deadline: new Date(ahora+900000).toISOString(), budget: [] };
  const ronda = (previa?.steps.at(-1)?.iteration || 0) + 1;
  const bloqueo = ahora >= Date.parse(limites.deadline) ? 'Venció el tiempo de revisión.'
    : ronda > 3 ? 'Se alcanzaron tres revisiones de esta toma.'
    : previa?.steps.some(p=>p.evidence_refs.includes('objetivo:'+version)) ? 'Sin cambios. Se conserva la revisión anterior.' : '';
  if (bloqueo) return { fuente, bloqueo };
  const evidencia = 'sha256:' + toma.hash;
  const pasos = fases.map((phase,i) => ({
    phase, iteration: ronda,
    status: ['passed','passed','passed','pending','blocked','blocked'][i],
    evidence_refs: i===0 ? [evidencia] : i<3 ? [evidencia, 'objetivo:'+version] : [],
    reason: [
      'Archivo local presente. El contenido y los derechos no se han verificado.',
      'Objetivo declarado por la persona. Se trata como una intención.',
      'Referencia local al audio de la toma.',
      'Se necesita una revisión independiente del contenido y los derechos.',
      'Consolidación desactivada en ensayo.',
      'Aprendizaje desactivado en ensayo.',
    ][i],
  }));
  return { fuente, registro: {
    loop_id: previa?.loop_id ?? crypto.randomUUID(), project_id: 'toma-'+toma.hash,
    objective: objetivo, input_version: version, limits: limites, status: 'awaiting_approval',
    executor_id: 'local-recorder', validator_id: 'unassigned',
    criteria: [
      { id:'evidencia', description:'Verificar el audio original por SHA-256', critical:true },
      { id:'revision', description:'Revisión humana independiente de contenido y derechos', critical:true },
    ],
    steps: [...(previa?.steps || []),...pasos], output_refs: [evidencia],
  } };
}
