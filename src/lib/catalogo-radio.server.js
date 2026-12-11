const CAMPOS_CATALOGO = ['id', 'titulo', 'autoria', 'coleccion', 'descripcion', 'duracion_seg', 'sha256'];

export async function catalogoRadio(entities) {
  const archivos = await entities.ArchivoAudio.filter(
    { derechos: 'autorizado', en_catalogo: true }, '-created_date', 100, 0, CAMPOS_CATALOGO,
  );
  return archivos.map(a => ({
    id: a.id, titulo: a.titulo, autoria: a.autoria || '', coleccion: a.coleccion || '',
    descripcion: a.descripcion || '', duracion: a.duracion_seg || 0, version: a.sha256 || null,
  }));
}
