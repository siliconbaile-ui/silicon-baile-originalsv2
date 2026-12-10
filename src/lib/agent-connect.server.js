import { secrets } from 'base44:runtime';
import { getRequest } from '@tanstack/react-start/server';
import { leerMensajesAgentConnectAura } from '@/lib/neo4j-aura.server';
import { prepararAportesAgentConnect, sesionAgentConnectAura } from '@/lib/agent-connect-aportes';

export const enDatosDePruebaAgentConnect = () => getRequest().headers.get('X-Data-Env') === 'dev';

export const credencialesAgentConnect = () => ({
  uri: secrets.get('NEO4J_URI'),
  database: secrets.get('NEO4J_DATABASE'),
  username: secrets.get('NEO4J_USERNAME'),
  password: secrets.get('NEO4J_PASSWORD'),
});

export const neo4jAgentConnectConfigurado = credentials => Object.values(credentials || {}).every(value => typeof value === 'string' && value.trim());

export async function elegibilidadAgentConnect(context) {
  if (context.user?.role === 'admin') return { elegible: true, moderador: true, estado: 'moderador' };
  const entities = context.getBase44().asServiceRole.entities;
  const [passport] = await entities.StartupPassport.filter({ created_by_id: context.user.id }, '-updated_date', 1);
  if (!passport) return { elegible: false, moderador: false, estado: 'sin_passport' };
  const [ficha] = await entities.FichaDirectorio.filter({ passport_id: passport.id, owner_id: context.user.id, estado: 'publicada' }, '-aprobada_en', 1);
  if (!ficha) return { elegible: false, moderador: false, estado: 'sin_ficha_publicada' };
  if (passport.updated_date && ficha.aprobada_en && passport.updated_date > ficha.aprobada_en) {
    return { elegible: false, moderador: false, estado: 'ficha_desactualizada' };
  }
  return { elegible: true, moderador: false, estado: 'aprobado', passport, ficha };
}

export async function contextoAgentConnectParaLya(context, credentials) {
  return prepararAportesAgentConnect({
    permitido: (await elegibilidadAgentConnect(context)).elegible,
    leer: sesion => leerMensajesAgentConnectAura(credentials, sesion, 40),
    entities: context.getBase44().asServiceRole.entities,
    sesion: sesionAgentConnectAura(enDatosDePruebaAgentConnect()),
  });
}
