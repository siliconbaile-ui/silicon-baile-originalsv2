import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin, firma } from '@/lib/admin.server';
import { assetsElevenLabs, claveElevenLabs, cuentaElevenLabs, guardarGenerado } from '@/lib/elevenlabs.server';

const PROGRAMA_DJ = 'Astroturista Night';

// "Que_Suene_Bajito_2026-12-06T055432.mp3" → "Que Suene Bajito"
const tituloDe = (nombre) => {
  const limpio = nombre.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+\d{4}\s+\d{2}\s+\d{2}T.*$/, '').replace(/\s+/g, ' ').trim();
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
};

// Music already generated in the ElevenCreative account, offered next to the manual import.
export const listMusicaElevenLabs = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [] };
  if (!claveElevenLabs()) return { forbidden: false, sinClave: true, items: [] };
  const [{ items }, previos] = await Promise.all([
    assetsElevenLabs(),
    context.getBase44().entities.ArchivoAudio.list('-created_date', 300),
  ]);
  const nombres = new Set(previos.map(a => a.nombre_original));
  return {
    forbidden: false,
    items: items.map(a => ({ id: a.id, nombre: a.nombre, mime: a.mime, creado: a.creado, titulo: tituloDe(a.nombre), importado: nombres.has(a.nombre) })),
  };
});

// Brings the chosen assets in as originals: private file, SHA-256, rights from the account plan, in the DJ's grid.
export const importarMusicaElevenLabs = createServerFn({ method: 'POST' }).middleware([requireUser])
  .inputValidator(z.object({ ids: z.array(z.string().min(6).max(64)).min(1).max(12) }))
  .handler(async ({ data, context }) => {
    assertAdmin(context);
    const sr = context.getBase44().asServiceRole;
    const [cuenta, { items }] = await Promise.all([cuentaElevenLabs(), assetsElevenLabs()]);
    const porId = new Map(items.map(i => [i.id, i]));
    const actor = firma(context.user);
    const importados = [];
    const omitidos = [];
    const errores = [];
    for (const id of data.ids) {
      const asset = porId.get(id);
      if (!asset) { omitidos.push(id); continue; }
      try {
        const [previo] = await sr.entities.ArchivoAudio.filter({ nombre_original: asset.nombre }, '-created_date', 1);
        if (previo) { omitidos.push(asset.nombre); continue; }
        const res = await fetch(asset.url);
        if (!res.ok) throw new Error(`La descarga respondió ${res.status}.`);
        const buffer = await res.arrayBuffer();
        const archivo = await guardarGenerado(sr, buffer, {
          titulo: tituloDe(asset.nombre), autoria: 'ElevenLabs · ElevenCreative',
          descripcion: 'Música generada en ElevenCreative y traída a la biblioteca de Orbital Radio.',
          nombre: asset.nombre, tier: cuenta.tier, actor,
        });
        await sr.entities.ArchivoAudio.update(archivo.id, { en_catalogo: true, coleccion: 'Orbital Radio · ElevenCreative' });
        importados.push({ id: archivo.id, titulo: archivo.titulo });
      } catch (error) { errores.push(`${asset.nombre}: ${error.message}`); }
    }
    if (importados.length) await sumarAlDj(sr, importados.map(a => a.id));
    return { importados, omitidos, errores };
  });

async function sumarAlDj(sr, ids) {
  const [programa] = await sr.entities.ProgramaRadio.filter({ nombre: PROGRAMA_DJ }, 'hora_inicio', 1);
  if (!programa) return;
  await sr.entities.ProgramaRadio.update(programa.id, { archivos: [...new Set([...(programa.archivos || []), ...ids])] });
}