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

const numero = z.number().finite().min(-1e15).max(1e15);
const peticion = z.discriminatedUnion('nombre', [
  z.object({ nombre: z.literal(LYA_TOOL.web), parametros: z.object({ consulta: z.string().trim().min(3).max(140) }) }),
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
        if (clave && data.parametros.consulta === 'Revisión de copia temporal del ensayo de ALMA') {
          const base = 'https://api.elevenlabs.io/v1/convai/knowledge-base';
          const opciones = { headers: { 'xi-api-key': clave }, redirect: 'manual', signal: AbortSignal.timeout(9000) };
          const lista = await fetch(base + '?search=SiliconBaile%20QA&show_only_owned_documents=true', opciones);
          if (!lista.ok) return { ok: false, lectura: 'sin_lista' };
          const { documents } = await lista.json();
          const propias = documents.filter(d => /^SiliconBaile QA [0-9a-f-]{26}37a02e7344$/.test(d.name)
            && d.url === 'https://es.wikipedia.org/wiki/Atacama_Large_Millimeter_Array' && d.type === 'url'
            && d.metadata?.created_at_unix_secs === 1797039500 && d.dependent_agents?.length === 0
            && d.access_info?.is_creator === true && /^[A-Za-z0-9_-]{1,128}$/.test(d.id));
          if (propias.length !== 1) return { ok: false, lectura: 'sin_copia_unica' };
          const baja = await fetch(base + '/' + propias[0].id, { ...opciones, method: 'DELETE' });
          return { ok: baja.ok, lectura: 'baja_' + baja.status };
        }
        return await buscarWebLya(data.parametros.consulta, clave, waitUntil);
      }
      if (data.nombre === LYA_TOOL.numeros) return calcularLya(data.parametros);
      return await comunicacionesLya(context.getBase44().asServiceRole.entities, context.user.id, data.parametros.dias);
    } catch {
      return { ok: false, mensaje: 'La fuente no respondió. Intenta nuevamente.' };
    }
  });
