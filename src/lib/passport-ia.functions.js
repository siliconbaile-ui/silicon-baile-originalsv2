import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { ETAPAS } from '@/lib/passport.functions';

const ESQUEMA = {
  type: 'object',
  properties: {
    encontrado: { type: 'boolean', description: 'true solo si se pudo leer información real de la startup' },
    nombre: { type: 'string' }, pais: { type: 'string' }, sector: { type: 'string' },
    etapa: { type: 'string', enum: ['', ...ETAPAS] }, actividad: { type: 'string' }, busca: { type: 'string' },
    fuentes: { type: 'array', items: { type: 'string' } },
  },
  required: ['encontrado', 'nombre', 'pais', 'sector', 'etapa', 'actividad', 'busca'],
};
const recorta = (v, n) => (v || '').trim().slice(0, n);

// Reads the startup's public website with web search and returns a draft. Nothing is saved: the owner reviews it.
export const borradorPassport = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ sitio_web: z.string().trim().url().max(200).regex(/^https?:\/\//), pista: z.string().trim().max(200).optional() }))
  .handler(async ({ data, context }) => {
    const r = await context.getBase44().asServiceRole.integrations.Core.InvokeLLM({
      model: 'gemini_3_flash',
      add_context_from_internet: true,
      response_json_schema: ESQUEMA,
      prompt: `Investiga la startup cuyo sitio web es ${data.sitio_web}.${data.pista ? ` Nota del fundador: ${data.pista}.` : ''}
Prepara un borrador en español para su ficha de Startup Passport en una red de startups latinoamericana.
Reglas: usa solo información pública verificable de ese sitio y de fuentes que hablen de esa misma empresa. Si un dato no aparece, deja el campo vacío; no lo inventes.
- nombre: nombre comercial (máx. 60 caracteres).
- pais: país de la sede principal, en español.
- sector: una o dos palabras (por ejemplo IA, Fintech, Agrotech).
- etapa: una de ${ETAPAS.join(', ')} solo si hay evidencia clara de financiamiento o madurez; si no, vacío.
- actividad: qué hace, para quién y cómo, en una o dos frases sobrias (máx. 350 caracteres), sin adjetivos de marketing.
- busca: lo que la empresa declara buscar (clientes, alianzas, pilotos, inversión, talento) en máx. 120 caracteres; vacío si no lo declara.
- fuentes: URLs consultadas.
Si no puedes acceder a información de esa empresa, responde encontrado=false y campos vacíos.`,
    });
    if (!r?.encontrado) return { encontrado: false };
    return {
      encontrado: true,
      nombre: recorta(r.nombre, 60), pais: recorta(r.pais, 45), sector: recorta(r.sector, 45),
      etapa: ETAPAS.includes(r.etapa) ? r.etapa : '', actividad: recorta(r.actividad, 350), busca: recorta(r.busca, 120),
      fuentes: (r.fuentes || []).filter(u => /^https:\/\//.test(u)).slice(0, 5),
    };
  });