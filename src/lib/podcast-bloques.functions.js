import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin, firma } from '@/lib/admin.server';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';
import { claveElevenLabs, usadoMes, vocesElevenLabs } from '@/lib/elevenlabs.server';
import { cotizarPodcast, escucharFrase, estudioPodcast, generarFrase, montarFrases, recuperarFrase } from '@/lib/podcast-bloques.server';

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const seleccion = z.object({ id, revision: z.iso.datetime({ offset: true, local: true }), voces: z.tuple([id, id]) });
const version = seleccion.extend({ plan: z.string().regex(/^[0-9a-f]{64}$/) });

function estudio(context) {
  assertAdmin(context);
  if (!esRamaConDatosDePrueba(getRequest())) throw new Error('El estudio por bloques solo está habilitado en la rama con Datos de prueba.');
  if (!claveElevenLabs()) throw new Error('ElevenLabs no está configurado.');
  const { entities, integrations } = context.getBase44().asServiceRole;
  return { entities, integrations, usuario: context.user.id, voces: vocesElevenLabs, clave: claveElevenLabs, uso: () => usadoMes(entities, 'voz') };
}

export const estadoEstudioPodcast = createServerFn({ method: 'GET' }).middleware([requireUser])
  .handler(async ({ context }) => {
    if (context.user.role !== 'admin' || !esRamaConDatosDePrueba(getRequest()) || !claveElevenLabs()) {
      return { habilitado: false, voces: [], capitulos: [], restantes: 0 };
    }
    return estudioPodcast(estudio(context));
  });

export const planPodcastBloques = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(seleccion)
  .handler(({ context, data }) => cotizarPodcast(estudio(context), data));

export const generarBloquePodcast = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(version.extend({ indice: z.number().int().min(0).max(199), aceptado: z.literal(true) }))
  .handler(({ context, data }) => generarFrase(estudio(context), data, firma(context.user)));

export const montarPodcastBloques = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(version)
  .handler(({ context, data }) => montarFrases(estudio(context), data, firma(context.user)));

export const escucharBloquePodcast = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(version.extend({ indice: z.number().int().min(0).max(199) }))
  .handler(({ context, data }) => escucharFrase(estudio(context), data));

export const conciliarBloquePodcast = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(version.extend({ indice: z.number().int().min(0).max(199) }))
  .handler(({ context, data }) => recuperarFrase(estudio(context), data, firma(context.user)));
