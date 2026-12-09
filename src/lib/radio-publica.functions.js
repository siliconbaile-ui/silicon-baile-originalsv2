import { createServerFn } from '@tanstack/react-start';

const CAMPOS_PROGRAMA = ['id', 'nombre', 'descripcion', 'conduccion', 'dias', 'hora_inicio', 'hora_fin', 'tono', 'modalidad'];

// What a listener may see: the published grid, the authorized catalog and a playable source. Availability is not 24/7 certification.
export const getRadioPublica = createServerFn({ method: 'GET' }).handler(async ({ context }) => {
  const sr = context.getBase44().asServiceRole;
  const [programas, archivos, [senal], [locutor]] = await Promise.all([
    sr.entities.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 100),
    sr.entities.ArchivoAudio.filter({ derechos: 'autorizado', en_catalogo: true }, '-created_date', 100),
    sr.entities.SenalRadio.list('-updated_date', 1),
    sr.entities.LocutorConfig.list('-updated_date', 1),
  ]);
  const catalogo = archivos.map(a => ({ id: a.id, titulo: a.titulo, autoria: a.autoria || '', coleccion: a.coleccion || '', descripcion: a.descripcion || '', duracion: a.duracion_seg || 0 }));
  const ids = new Set(catalogo.map(a => a.id));
  return {
    programas: programas.map(p => ({ ...Object.fromEntries(CAMPOS_PROGRAMA.map(k => [k, p[k] ?? null])), archivos: (p.archivos || []).filter(id => ids.has(id)) })),
    catalogo,
    locutor: !!(locutor?.activo && locutor.voice_id),
    // The app-owned endpoint chains authorized files for each player session; this does not certify a shared broadcast.
    senal: senal?.estado === 'verificada' && senal.publica && senal.url_stream
      ? { disponible: true, nombre: senal.nombre || 'Señal común de Orbital Radio', url: senal.url_stream }
      : catalogo.length
        ? { disponible: true, propia: true, nombre: 'Señal de Orbital Radio', url: '/api/senal' }
        : { disponible: false },
  };
});
