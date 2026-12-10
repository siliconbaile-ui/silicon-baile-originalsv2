import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin } from '@/lib/admin.server';
import { ahoraChile, programaEn } from '@/lib/radio-constantes';

const EntradaSet = z.object({
  programa_id: z.string().min(1).max(64),
  archivos: z.array(z.string().min(1).max(64)).length(2).refine(ids => new Set(ids).size === 2),
});

export const agregarSetDjAParrilla = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(EntradaSet)
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const entities = context.getBase44().asServiceRole.entities;
    const programa = await entities.ProgramaRadio.get(data.programa_id).catch(error => error.status === 404 ? null : Promise.reject(error));
    if (!programa || programa.estado !== 'publicado' || programaEn([programa], ahoraChile().minuto)?.id !== programa.id) {
      throw new Error('Solo puedes agregar el set al programa publicado que está al aire ahora.');
    }

    const pistas = await Promise.all(data.archivos.map(id => entities.ArchivoAudio.get(id).catch(error => error.status === 404 ? null : Promise.reject(error))));
    if (pistas.some(pista => !pista || pista.derechos !== 'autorizado' || !pista.en_catalogo)) {
      throw new Error('Ambas tornamesas deben usar originales autorizados y publicados en el catálogo.');
    }

    const archivos = [...(programa.archivos || []).filter(id => !data.archivos.includes(id)), ...data.archivos];
    if (archivos.length > 50) throw new Error('El bloque llegó al límite de 50 pistas; ajusta la parrilla antes de agregar el set.');
    await entities.ProgramaRadio.update(programa.id, { archivos });
    return { programa_id: programa.id, programa: programa.nombre, archivos };
  });
