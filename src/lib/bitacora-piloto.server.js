import { z } from 'zod';
import { esPiloto } from './bitacora.js';
import { esRamaConDatosDePrueba } from './silicon-entorno.server.js';

export const entradaBitacora = z.strictObject({
  aceptado: z.literal(true),
  notas: z.string().trim().max(1200),
});

export function permisoBitacora(context, request) {
  if (!context.user?.id || context.user.role !== 'admin' || !esRamaConDatosDePrueba(request)) {
    throw new Error('Solo administración puede preparar el piloto en una rama con Datos de prueba.');
  }
  return { e: context.getBase44().entities, usuario: context.user.id };
}

// Mismo Passport vigente que usa Podcast Factory. Evitar coincidencias parciales con otras empresas.
export function esPassportPiloto(passport, usuario) {
  return Boolean(usuario && passport?.id && passport.created_by_id === usuario
    && typeof passport.nombre === 'string' && /^b2[ -]?bytes(?:\.dev)?$/i.test(passport.nombre.trim()));
}

async function passportPiloto(e, usuario) {
  if (!usuario) return null;
  const [p] = await e.StartupPassport.filter({ created_by_id: usuario }, '-created_date', 1);
  return esPassportPiloto(p, usuario) ? p : null;
}

const propio = (p, c) => p && c.owner_id === p.created_by_id && p.id === c.passport_id
  && c.estado === 'en_produccion' && c.version === 0 && !c.archivo_id;

export async function capitulosVisibles(e, usuario, capitulos) {
  if (!capitulos.some(esPiloto)) return capitulos;
  const p = await passportPiloto(e, usuario);
  return capitulos.filter(c => !esPiloto(c) || propio(p, c));
}

export async function verificarEdicionPiloto(e, usuario, c) {
  if (esPiloto(c) && !propio(await passportPiloto(e, usuario), c)) {
    throw new Error('Solo el titular del Startup Passport de B2Bytes puede editar el piloto en borrador.');
  }
}
