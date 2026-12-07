import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin } from '@/lib/admin.server';
import { DIA_KEYS, MODALIDAD_KEYS, TONO_KEYS, diasTexto, seSuperponen } from '@/lib/radio-constantes';

export const listProgramas = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [], archivos: [] };
  const e = context.getBase44().entities;
  const [items, archivos] = await Promise.all([e.ProgramaRadio.list('hora_inicio', 200), e.ArchivoAudio.filter({ derechos: 'autorizado' }, 'titulo', 200)]);
  return { forbidden: false, items, archivos: archivos.map(a => ({ id: a.id, titulo: a.titulo })) };
});

const Programa = z.object({
  id: z.string().max(64).optional(), nombre: z.string().trim().min(1).max(80), descripcion: z.string().trim().max(400).optional(), conduccion: z.string().trim().max(80).optional(),
  dias: z.array(z.enum(DIA_KEYS)).min(1).max(7), hora_inicio: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), hora_fin: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/),
  tono: z.enum(TONO_KEYS), modalidad: z.enum(MODALIDAD_KEYS), archivos: z.array(z.string().max(64)).max(50).optional(), estado: z.enum(['borrador', 'publicado', 'suspendido']),
});

export const savePrograma = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(Programa).handler(async ({ data, context }) => {
  assertAdmin(context);
  if (data.hora_inicio === data.hora_fin) throw new Error('El inicio y el término no pueden ser iguales.');
  const table = context.getBase44().entities.ProgramaRadio;
  const { id, ...fields } = data;
  if (fields.estado === 'publicado') {
    const otros = (await table.filter({ estado: 'publicado' }, 'hora_inicio', 200)).filter(p => p.id !== id);
    const choque = otros.find(p => seSuperponen(p, fields));
    if (choque) throw new Error(`Se superpone con «${choque.nombre}» (${diasTexto(choque.dias)}, ${choque.hora_inicio}–${choque.hora_fin}). Ajusta el horario o deja uno en borrador.`);
  }
  const saved = id ? await table.update(id, fields) : await table.create(fields);
  return { id: saved.id };
});

export const deletePrograma = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({ id: z.string().min(1).max(64) })).handler(async ({ data, context }) => {
  assertAdmin(context);
  await context.getBase44().entities.ProgramaRadio.delete(data.id);
  return { ok: true };
});