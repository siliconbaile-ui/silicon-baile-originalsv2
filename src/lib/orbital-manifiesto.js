import { z } from 'zod';

export const REFERENCIA_MANIFIESTO = 'orbital-p2-manifiesto-ensayo';
const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const sha = z.string().regex(/^[0-9a-f]{64}$/);
const corteUTC = z.iso.datetime().refine(s => Date.parse(s) % 2000 === 0);
const Medio = z.strictObject({
  id, sha256: sha, title: z.string().trim().min(1).max(100),
  original: z.strictObject({ id, sha256: sha }).optional(),
});
const Manifiesto = z.strictObject({
  stationId: z.literal('orbital'),
  revision: id,
  policyRevision: id,
  slots: z.array(z.strictObject({ id, startsAt: corteUTC, endsAt: corteUTC, primary: Medio, standby: Medio })).min(1).max(100),
});
const Sobre = z.strictObject({ manifest: Manifiesto, hash: sha });

export async function shaOrbital(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
}

export async function firmarManifiesto(input) {
  const manifest = Manifiesto.parse(input);
  const usados = new Set();
  let fin = -Infinity;
  for (const s of manifest.slots) {
    const ini = Date.parse(s.startsAt), end = Date.parse(s.endsAt);
    if (ini < fin || end <= ini || usados.has(s.id) || s.primary.sha256 === s.standby.sha256) {
      throw Error('Manifiesto con intervalo solapado, repetido o con reserva idéntica');
    }
    usados.add(s.id);
    fin = end;
  }
  return { manifest, hash: await shaOrbital(new TextEncoder().encode(JSON.stringify(manifest))) };
}

export async function verificarManifiesto(raw) {
  const sobre = Sobre.parse(raw);
  const validado = await firmarManifiesto(sobre.manifest);
  if (validado.hash !== sobre.hash) throw Error('La huella del manifiesto no coincide');
  return validado.manifest;
}
