import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { secrets } from 'base44:runtime';
import { waitUntil } from 'cloudflare:workers';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin } from '@/lib/admin.server';
import { LYA_OPERACIONES, LYA_TOOL } from '@/lib/lya-tools';
import { buscarWebLya, calcularLya, comunicacionesLya } from '@/lib/lya-tools.server';
import { adjuntarLecturaLya } from '@/lib/lya-podcast-firma.server';

const numero = z.number().finite().min(-1e15).max(1e15);
const peticion = z.discriminatedUnion('nombre', [
  z.object({ nombre: z.literal(LYA_TOOL.web), panel: z.boolean().default(false), lecturaDiferida: z.boolean().default(false), parametros: z.object({ consulta: z.string().trim().min(3).max(140) }) }),
  z.object({ nombre: z.literal(LYA_TOOL.datos), parametros: z.object({ dias: z.number().int().min(1).max(365) }) }),
  z.object({ nombre: z.literal(LYA_TOOL.numeros), parametros: z.object({ operacion: z.enum(LYA_OPERACIONES), a: numero, b: numero }) }),
]);

export const ejecutarHerramientaLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .validator(peticion)
  .handler(async ({ context, data }) => {
    assertAdmin(context);
    try {
      if (data.nombre === LYA_TOOL.web) {
        const clave = esRamaConDatosDePrueba(getRequest()) ? secrets.get('ELEVENLABS_API_KEY') : null;
        const lectura = buscarWebLya(data.parametros.consulta, clave, data.panel || data.lecturaDiferida && clave ? undefined : waitUntil);
        if (data.lecturaDiferida && clave) {
          // Mantener la limpieza de la copia temporal aunque se cierre la llamada.
          waitUntil(lectura.then(r => {
            if (r.revisarLimpieza) console.warn('Lya QA · revisión de copia pública pendiente');
          }).catch(() => {}));
        }
        return await adjuntarLecturaLya(await lectura, data.parametros.consulta, context.user.id, clave);
      }
      if (data.nombre === LYA_TOOL.numeros) return calcularLya(data.parametros);
      return await comunicacionesLya(context.getBase44().asServiceRole.entities, context.user.id, data.parametros.dias);
    } catch {
      return { ok: false, mensaje: 'La fuente no respondió. Intenta nuevamente.' };
    }
  });
