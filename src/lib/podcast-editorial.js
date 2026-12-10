export const editaPodcast = capitulo => ['brief', 'en_produccion', 'cambios_pedidos'].includes(capitulo?.estado)
  || (capitulo?.estado === 'aprobado' && !Number.isFinite(Date.parse(capitulo.aprobado_en)));

export function revisaPodcast(capitulo, titular, version, revision) {
  return capitulo?.estado === 'en_revision' && capitulo.owner_id === titular
    && version > 0 && capitulo.version === version && capitulo.updated_date === revision;
}

export function estadoPodcastPublicado(capitulo, editor, publicar) {
  if (!publicar) return capitulo?.estado === 'publicado' ? 'aprobado' : null;
  return capitulo?.estado === 'aprobado' && capitulo.owner_id !== editor && capitulo.version > 0
    && Number.isFinite(Date.parse(capitulo.aprobado_en)) ? 'publicado' : null;
}

export async function aplicarRevisionPodcast(tabla, capitulo, cambios) {
  const resultado = await tabla.updateMany({
    id: capitulo.id, estado: capitulo.estado, version: capitulo.version, updated_date: capitulo.updated_date,
  }, { $set: cambios });
  return resultado.updated === 1;
}
