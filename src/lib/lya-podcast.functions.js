import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin } from '@/lib/admin.server';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';
import { claveElevenLabs, vocesElevenLabs } from '@/lib/elevenlabs.server';
import { generarGuionLya, guardarGuionLya, panelLya } from '@/lib/lya-podcast.server';

function taller(context) {
  assertAdmin(context);
  if (!esRamaConDatosDePrueba(getRequest())) throw new Error('Activa Datos de prueba en la rama para producir con Lya.');
  const clave = claveElevenLabs();
  if (!clave) throw new Error('Revisa la configuración de ElevenLabs.');
  const { entities, integrations } = context.getBase44().asServiceRole;
  return { e: entities, usuario: context.user.id, clave, voces: vocesElevenLabs,
    invocar: entrada => integrations.Core.InvokeLLM(entrada) };
}

const ficha = z.string().min(45).max(65000);

export const listaPanelPodcastLya = createServerFn({ method: 'GET' }).middleware([requireUser])
  .handler(({ context }) => panelLya(taller(context)));

export const crearGuionPodcastLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.strictObject({
    lectura: ficha.optional(), investigacion_id: z.string().regex(/^[a-zA-Z0-9_-]{8,80}$/).optional(),
    indicaciones: z.string().trim().max(1200), extension: z.enum(['breve', 'normal']), aceptado: z.literal(true),
    ampliar: z.strictObject({
      id: z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
      revision: z.iso.datetime({ offset: true, local: true }),
    }).optional(),
  }))
  .handler(({ context, data }) => generarGuionLya(taller(context), data));

export const guardarPodcastLya = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.strictObject({ propuesta: ficha, aceptado: z.literal(true), confirmarAmpliacion: z.boolean().optional() }))
  .handler(({ context, data }) => guardarGuionLya(taller(context), data));
