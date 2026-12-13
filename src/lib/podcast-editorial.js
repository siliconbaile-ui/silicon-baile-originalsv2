import { esPiloto } from './bitacora.js';

export const editaPodcast = capitulo => ['brief', 'en_produccion', 'cambios_pedidos'].includes(capitulo?.estado)
  || (capitulo?.estado === 'aprobado' && !Number.isFinite(Date.parse(capitulo.aprobado_en)));

export function revisaPodcast(capitulo, titular, version, revision) {
  return !esPiloto(capitulo) && capitulo?.estado === 'en_revision' && capitulo.owner_id === titular
    && version > 0 && capitulo.version === version && capitulo.updated_date === revision;
}

export function estadoPodcastPublicado(capitulo, editor, publicar) {
  if (esPiloto(capitulo)) return null;
  if (!publicar) return capitulo?.estado === 'publicado' ? 'aprobado' : null;
  return capitulo?.estado === 'aprobado' && capitulo.owner_id !== editor && capitulo.version > 0
    && Number.isFinite(Date.parse(capitulo.aprobado_en)) ? 'publicado' : null;
}

export async function aplicarRevisionPodcast(tabla, capitulo, cambios) {
  if (esPiloto(capitulo) && (capitulo.estado !== 'en_produccion' || capitulo.version !== 0 || capitulo.archivo_id
    || Object.keys(cambios).some(k => !['guion', 'notas_produccion', 'archivo_id', 'estado'].includes(k))
    || ('estado' in cambios && cambios.estado !== capitulo.estado)
    || ('archivo_id' in cambios && cambios.archivo_id !== ''))) return false;
  const resultado = await tabla.updateMany({
    id: capitulo.id, estado: capitulo.estado, version: capitulo.version, updated_date: capitulo.updated_date,
    ...(esPiloto(capitulo) && { objetivo: capitulo.objetivo, owner_id: capitulo.owner_id, passport_id: capitulo.passport_id }),
  }, { $set: cambios });
  return resultado.updated === 1;
}
