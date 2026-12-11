import { secrets } from 'base44:runtime';
import { VERSION_CONSENTIMIENTO_MEMORIA } from './memoria-lya-consentimiento.js';

export const credencialesMemoriaAura = () => ({
  uri: secrets.get('NEO4J_URI'),
  database: secrets.get('NEO4J_DATABASE'),
  username: secrets.get('NEO4J_USERNAME'),
  password: secrets.get('NEO4J_PASSWORD'),
});

export const memoriaAuraConfigurada = credentials => Object.values(credentials).every(value => typeof value === 'string' && value.trim());

export async function ultimoConsentimientoMemoria(entities, userId) {
  const [record] = await entities.ConsentimientoMemoriaLya.filter({ user_id: userId }, '-momento', 1);
  return record || null;
}

export const consentimientoMemoriaVigente = permiso => Boolean(permiso?.aceptado && permiso.version === VERSION_CONSENTIMIENTO_MEMORIA);
