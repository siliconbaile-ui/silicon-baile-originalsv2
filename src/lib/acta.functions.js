import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';

// Turns the transcript of a call with Lya into a meeting record anyone can take away.
export const actaLlamada = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ mensajes: z.array(z.object({ quien: z.enum(['agente', 'tu']), texto: z.string().max(4000) })).min(1).max(600) }))
  .handler(async ({ data, context }) => {
    const transcripcion = data.mensajes.map(m => `${m.quien === 'agente' ? 'Lya' : 'Participante'}: ${m.texto}`).join('\n').slice(0, 60000);
    const acta = await context.getBase44().asServiceRole.integrations.Core.InvokeLLM({
      prompt: `Eres la secretaria ejecutiva de SiliconBaile Originals. Con la transcripción de una reunión de voz entre Lya (agente de IA de SiliconBaile) y un participante, redacta en español de Chile un acta profesional en Markdown con estas secciones: Resumen ejecutivo; Temas tratados; Propuestas y campañas (con objetivo, público, piezas, calendario y métricas si se mencionaron); Borradores de acuerdos o contratos mencionados (con sus cláusulas, aclarando que son borradores para revisión legal); Acuerdos; Próximos pasos (responsable y fecha si se dijeron); Preguntas abiertas. Usa solo lo dicho en la transcripción: no inventes cifras, precios, nombres ni fechas. Si una sección no tiene contenido, escribe "Sin registro".\n\nTranscripción:\n${transcripcion}`,
    });
    return { acta: `# Acta de reunión · SiliconBaile Originals\n\n_${new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago' })} · ${context.user.full_name || ''}_\n\n${acta}\n\n---\n\n## Transcripción completa\n\n${transcripcion}` };
  });