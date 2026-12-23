import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin, firma } from '@/lib/admin.server';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';
import { assetsElevenLabs, claveElevenLabs } from '@/lib/elevenlabs.server';
import { importarOriginal } from './catalogo-eleven.js';

function revision(context) {
  assertAdmin(context);
  if (!esRamaConDatosDePrueba(getRequest())) throw Error('La importación está disponible solo en la rama con datos de prueba.');
}

export const listMusicaElevenLabs = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [] };
  if (!esRamaConDatosDePrueba(getRequest())) return { soloRevision: true, items: [] };
  if (!claveElevenLabs()) return { sinClave: true, items: [] };
  const [{ items }, audios, videos] = await Promise.all([
    assetsElevenLabs(), context.getBase44().entities.ArchivoAudio.list('-created_date', 1000),
    context.getBase44().entities.ArchivoVideo.list('-created_date', 1000),
  ]);
  const ids = new Set([...audios, ...videos].flatMap(a => a.eleven_asset_ids || []));
  return { items: items.map(({ url, ...a }) => ({ ...a, disponible: Boolean(url), importado: ids.has(a.id), titulo: a.nombre })) };
});

// Original URLs are returned only to an administrator in the private review environment.
export const exportarOriginalesElevenLabs = createServerFn({ method: 'POST' }).middleware([requireUser]).handler(async ({ context }) => {
  revision(context);
  return { ...(await assetsElevenLabs()), creado: new Date().toISOString(), destino: 'Base44 dev · Silicon Baile · importación privada' };
});

export const importarMusicaElevenLabs = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ ids: z.array(z.string().min(6).max(64)).min(1).max(1) }))
  .handler(async ({ data, context }) => {
    revision(context);
    const sr = context.getBase44().asServiceRole;
    const { items } = await assetsElevenLabs();
    const importados = [], omitidos = [], errores = [];
    for (const id of data.ids) {
      const asset = items.find(a => a.id === id);
      if (!asset) { errores.push('Original no disponible en la cuenta conectada.'); continue; }
      try {
        const r = await importarOriginal({ asset, actor: firma(context.user),
          tabla: sr.entities[asset.tipo === 'video' ? 'ArchivoVideo' : 'ArchivoAudio'],
          descargar: async url => {
            const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
            if (Number(r.headers.get('content-length')) > 50 * 1024 * 1024) throw Error('Usa la importación nativa para este original mayor de 50 MB.');
            return r;
          },
          subir: file => sr.integrations.Core.UploadPrivateFile({ file }),
        });
        (r.duplicado ? omitidos : importados).push(r);
      } catch { errores.push(`${asset.nombre}: no se completó. Puedes reintentar sin duplicar el contenido.`); }
    }
    return { importados, omitidos, errores };
  });

export const listVideosPrivados = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  revision(context);
  const rows = await context.getBase44().entities.ArchivoVideo.list('-created_date', 1000);
  return rows.map(({ id, titulo, mime, tamano_bytes }) => ({ id, titulo, mime, tamano_bytes }));
});

export const verVideoPrivado = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ id: z.string().regex(/^[a-zA-Z0-9_-]{6,64}$/) }))
  .handler(async ({ data, context }) => {
    revision(context);
    const cliente = context.getBase44();
    const a = await cliente.entities.ArchivoVideo.get(data.id);
    if (!a.file_uri?.startsWith('mp/') || a.derechos === 'denegado') throw Error('Vídeo no disponible.');
    const { signed_url } = await cliente.integrations.Core.CreateFileSignedUrl({ file_uri: a.file_uri, expires_in: 3600 });
    return { url: signed_url };
  });

