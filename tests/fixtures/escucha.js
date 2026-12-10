export const estacion = { stationId: 'orbital', fuente: null };
export const publicado = { id: 'episodio01', titulo: 'Primer episodio de prueba', version: 1, estado: 'publicado', publicado_en: '2026-12-10T12:00:00Z', archivo_id: 'archivo01' };
export const borrador = { ...publicado, id: 'episodio02', estado: 'en_revision', archivo_id: 'archivo02', owner_id: 'titular02', guion: 'Borrador privado' };
export const original = { id: 'archivo01', derechos: 'autorizado', en_catalogo: false, titulo: 'Original de prueba', duracion_seg: 2, tamano_bytes: 16000, mime: 'audio/mpeg', sha256: 'a'.repeat(64), file_uri: 'private://fixture-original', evidencia_derechos: 'Solo para fixture' };
export const privado = { ...original, id: 'archivo02', sha256: 'b'.repeat(64), file_uri: 'private://fixture-borrador' };

export function entidades(episodios = [publicado, borrador], archivos = [original, privado]) {
  function tabla(filas) {
    return {
      get: async id => filas.find(f => f.id === id) ?? null,
      filter: async (filtro, orden, limite) => filas.filter(f => Object.entries(filtro).every(([k, v]) => f[k] === v)).slice(0, limite),
    };
  }
  return { CapituloPodcast: tabla(episodios), ArchivoAudio: tabla(archivos) };
}
