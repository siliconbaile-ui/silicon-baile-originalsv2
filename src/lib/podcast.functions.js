import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { getRequest } from '@tanstack/react-start/server';
import { paginaEpisodios, respuestaEpisodio, tieneFichaPublica } from '@/lib/escucha-publica.server';
import { ahoraIso, assertAdmin } from '@/lib/admin.server';

const Id = z.string().min(1).max(64);
const MAX_ABIERTOS = 3;
const no404 = error => { if (error.status === 404) return null; throw error; };
const CAMPOS = ['id', 'titulo', 'startup_nombre', 'objetivo', 'audiencia', 'mensajes', 'fuentes', 'guion', 'estado', 'version', 'notas_produccion', 'comentario_titular', 'publicado_en', 'updated_date'];

// Adds the authorized original of each version; an original whose rights were revoked is not offered.
async function conArchivos(e, caps) {
  const ids = [...new Set(caps.map(c => c.archivo_id).filter(Boolean))];
  const archivos = ids.length ? await e.ArchivoAudio.filter({ id: { $in: ids }, derechos: 'autorizado' }, '-created_date', ids.length) : [];
  const porId = new Map(archivos.map(a => [a.id, { id: a.id, titulo: a.titulo, autoria: a.autoria || '', duracion: a.duracion_seg || 0, transcripcion: a.transcripcion || '' }]));
  return caps.map(c => ({ ...Object.fromEntries(CAMPOS.map(k => [k, c[k] ?? ''])), ficha_id: c.ficha_id || '', archivo: porId.get(c.archivo_id) ?? null }));
}

export const leerEpisodioPublico = createServerFn({ method: 'GET' }).validator(z.object({ slug: z.string() })).handler(async ({ context, data }) => {
  const res = await respuestaEpisodio(context.getBase44().asServiceRole.entities, data.slug, new URL(getRequest().url).origin);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('No se pudo cargar el episodio.');
  return res.json();
});

export const cargarPaginaEpisodios = createServerFn({ method: 'GET' })
  .validator(z.object({ cursor: z.string().regex(/^[A-Za-z0-9_-]{6,64}$/).optional() }))
  .handler(({ context, data }) => paginaEpisodios(context.getBase44().asServiceRole.entities, data));

export const listCapitulosPublicados = createServerFn({ method: 'GET' }).handler(async ({ context }) => {
  const e = context.getBase44().asServiceRole.entities;
  const publicados = await e.CapituloPodcast.filter({ estado: 'publicado' }, '-publicado_en', 200);
  const ids = [...new Set(publicados.map(c => c.archivo_id).filter(Boolean))];
  if (!ids.length) return [];
  const autorizados = await e.ArchivoAudio.filter({ id: { $in: ids }, derechos: 'autorizado' }, '-created_date', ids.length);
  const porId = new Map(autorizados.map(a => [a.id, a]));
  return publicados.flatMap(c => {
    const a = porId.get(c.archivo_id);
    if (!a) return [];
    return [{ id: c.id, titulo: c.titulo, ficha_id: c.ficha_id, detalleDisponible: tieneFichaPublica(c, a),
      archivo: { id: a.id, titulo: a.titulo, autoria: a.autoria || '', duracion: a.duracion_seg || 0, version: a.sha256 || null } }];
  });
});

export const listMisCapitulos = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  const e = context.getBase44().asServiceRole.entities;
  const [[passport], caps] = await Promise.all([
    e.StartupPassport.filter({ created_by_id: context.user.id }, '-created_date', 1),
    e.CapituloPodcast.filter({ owner_id: context.user.id }, '-created_date', 50),
  ]);
  return { passport: passport ? { nombre: passport.nombre } : null, capitulos: await conArchivos(e, caps) };
});

export const crearBrief = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({
  titulo: z.string().trim().min(3).max(120), objetivo: z.string().trim().min(10).max(800), audiencia: z.string().trim().max(300).optional(),
  mensajes: z.string().trim().max(1500).optional(), fuentes: z.string().trim().max(1500).optional(),
})).handler(async ({ data, context }) => {
  const e = context.getBase44().asServiceRole.entities;
  const [passport] = await e.StartupPassport.filter({ created_by_id: context.user.id }, '-created_date', 1);
  if (!passport) throw new Error('Crea primero tu Startup Passport.');
  const abiertos = await e.CapituloPodcast.count({ owner_id: context.user.id, estado: { $ne: 'publicado' } });
  if (abiertos >= MAX_ABIERTOS) throw new Error(`Tienes ${MAX_ABIERTOS} capítulos en curso. Termina uno antes de abrir otro brief.`);
  const saved = await e.CapituloPodcast.create({ ...data, owner_id: context.user.id, passport_id: passport.id, startup_nombre: passport.nombre, estado: 'brief', version: 0 });
  return { id: saved.id };
});

// The owner approves the exact version (script + original) or asks for changes.
export const revisarVersion = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: Id, decision: z.enum(['aprobado', 'cambios_pedidos']), comentario: z.string().trim().max(800).optional() }))
  .handler(async ({ data, context }) => {
    const e = context.getBase44().asServiceRole.entities;
    const c = await e.CapituloPodcast.get(data.id).catch(no404);
    if (!c || c.owner_id !== context.user.id || c.estado !== 'en_revision') throw new Error('Esta versión ya no está esperando tu revisión.');
    if (data.decision === 'cambios_pedidos' && !data.comentario) throw new Error('Cuenta qué cambios necesitas.');
    await e.CapituloPodcast.update(c.id, { estado: data.decision, comentario_titular: data.comentario || '', ...(data.decision === 'aprobado' ? { aprobado_en: ahoraIso() } : {}) });
    return { id: c.id };
  });

export const listProduccion = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, capitulos: [], archivos: [] };
  const e = context.getBase44().entities;
  const [caps, archivos] = await Promise.all([e.CapituloPodcast.list('-updated_date', 200), e.ArchivoAudio.filter({ derechos: 'autorizado' }, '-created_date', 200)]);
  const archivo_ids = new Map(caps.map(c => [c.id, c.archivo_id || '']));
  return { forbidden: false, capitulos: (await conArchivos(e, caps)).map(c => ({ ...c, archivo_id: archivo_ids.get(c.id) })), archivos: archivos.map(a => ({ id: a.id, titulo: a.titulo })) };
});

export const guardarProduccion = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({
  id: Id, guion: z.string().max(20000), archivo_id: z.union([z.literal(''), Id]), notas_produccion: z.string().max(1500), enviar: z.boolean(),
})).handler(async ({ data, context }) => {
  assertAdmin(context);
  const e = context.getBase44().entities;
  const c = await e.CapituloPodcast.get(data.id);
  if (['aprobado', 'publicado'].includes(c.estado)) throw new Error('Esta versión ya fue aprobada por el titular. No se puede editar.');
  if (data.archivo_id) {
    const a = await e.ArchivoAudio.get(data.archivo_id).catch(no404);
    if (a?.derechos !== 'autorizado') throw new Error('Solo se puede usar un original con derechos autorizados.');
  }
  if (data.enviar && (!data.guion.trim() || !data.archivo_id)) throw new Error('Para enviar a revisión hacen falta el guion y el original de audio.');
  const estado = data.enviar ? 'en_revision' : c.estado === 'brief' ? 'en_produccion' : c.estado;
  await e.CapituloPodcast.update(c.id, { guion: data.guion, archivo_id: data.archivo_id, notas_produccion: data.notas_produccion, estado, ...(data.enviar ? { version: (c.version || 0) + 1 } : {}) });
  return { estado };
});

export const publicarCapitulo = createServerFn({ method: 'POST' }).middleware([requireUser]).inputValidator(z.object({ id: Id, publicar: z.boolean() })).handler(async ({ data, context }) => {
  assertAdmin(context);
  const e = context.getBase44().entities;
  const c = await e.CapituloPodcast.get(data.id);
  if (!data.publicar) { await e.CapituloPodcast.update(c.id, { estado: 'aprobado' }); return { estado: 'aprobado' }; }
  if (c.estado !== 'aprobado') throw new Error('Solo se publica una versión aprobada por el titular.');
  const [ficha] = await e.FichaDirectorio.filter({ passport_id: c.passport_id, estado: 'publicada' }, '-created_date', 1);
  if (!ficha) throw new Error('La startup necesita su ficha aprobada en el directorio para publicar.');
  const a = await e.ArchivoAudio.get(c.archivo_id).catch(no404);
  if (a?.derechos !== 'autorizado') throw new Error('El original de esta versión ya no tiene derechos autorizados.');
  await e.CapituloPodcast.update(c.id, { estado: 'publicado', ficha_id: ficha.id, publicado_en: ahoraIso() });
  return { estado: 'publicado' };
});