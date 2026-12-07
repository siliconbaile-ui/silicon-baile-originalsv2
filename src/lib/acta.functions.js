import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';

const PROMPT = t => `Eres la secretaria ejecutiva de SiliconBaile Originals. Con la transcripción de una reunión de voz entre Lya (agente de IA de SiliconBaile) y un participante, redacta en español de Chile un acta profesional en Markdown con estas secciones: Resumen ejecutivo; Temas tratados; Propuestas y campañas (con objetivo, público, piezas, calendario y métricas si se mencionaron); Borradores de acuerdos o contratos mencionados (con sus cláusulas, aclarando que son borradores para revisión legal); Acuerdos; Próximos pasos (responsable y fecha si se dijeron); Preguntas abiertas. Usa solo lo dicho en la transcripción: no inventes cifras, precios, nombres ni fechas. Si una sección no tiene contenido, escribe "Sin registro". Devuelve también un título corto (máximo 80 caracteres) que describa la reunión.\n\nTranscripción:\n${t}`;

// Turns the transcript of a call with Lya into a meeting record and keeps it in Meeting Studio.
export const actaLlamada = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ mensajes: z.array(z.object({ quien: z.enum(['agente', 'tu']), texto: z.string().max(4000) })).min(1).max(600) }))
  .handler(async ({ data, context }) => {
    const transcripcion = data.mensajes.map(m => `${m.quien === 'agente' ? 'Lya' : 'Participante'}: ${m.texto}`).join('\n').slice(0, 60000);
    const r = await context.getBase44().asServiceRole.integrations.Core.InvokeLLM({
      prompt: PROMPT(transcripcion),
      response_json_schema: { type: 'object', properties: { titulo: { type: 'string' }, acta: { type: 'string' } }, required: ['titulo', 'acta'] },
    });
    const momento = new Date().toISOString();
    const participante = context.user.full_name || context.user.email;
    const fecha = new Date(momento).toLocaleString('es-CL', { timeZone: 'America/Santiago' });
    const acta = `# ${r.titulo}\n\n_${fecha} · ${participante}_\n\n${r.acta}`;
    const registro = await context.getBase44().entities.ActaReunion.create({ titulo: r.titulo.slice(0, 120), acta, transcripcion, participante, turnos: data.mensajes.length, momento });
    return { id: registro.id, acta: `${acta}\n\n---\n\n## Transcripción completa\n\n${transcripcion}` };
  });

export const listActas = createServerFn({ method: 'GET' }).middleware([requireUser])
  .handler(async ({ context }) => {
    const page = await context.getBase44().entities.ActaReunion.list({ sort: '-momento', limit: 50 });
    return { actas: page.items, esAdmin: context.user.role === 'admin' };
  });

export const borrarActa = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: z.string().min(1).max(64) }))
  .handler(({ data, context }) => context.getBase44().entities.ActaReunion.delete(data.id));