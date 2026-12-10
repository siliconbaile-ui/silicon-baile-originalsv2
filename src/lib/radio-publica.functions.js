import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { construirParrilla } from '@/lib/orbital-parrilla';
import { esEnsayoOrbital } from '@/lib/orbital-entorno.server';
import { estadoOrbital } from '@/lib/escucha-publica.server';

const CAMPOS_PROGRAMA = ['id', 'nombre', 'descripcion', 'conduccion', 'dias', 'hora_inicio', 'hora_fin', 'tono', 'modalidad'];

export const getRadioPublica = createServerFn({ method: 'GET' }).handler(async ({ context }) => {
  const e = context.getBase44().asServiceRole.entities;
  const [programas, archivos, [locutor]] = await Promise.all([
    e.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 100),
    e.ArchivoAudio.filter({ derechos: 'autorizado', en_catalogo: true }, '-created_date', 100),
    e.LocutorConfig.list('-updated_date', 1),
  ]);
  const catalogo = archivos.map(a => ({ id: a.id, titulo: a.titulo, autoria: a.autoria || '', coleccion: a.coleccion || '', descripcion: a.descripcion || '', duracion: a.duracion_seg || 0, version: a.sha256 || null }));
  const ids = new Set(catalogo.map(a => a.id));
  const request = getRequest();
  return {
    slots: construirParrilla(programas),
    ensayoOrbital: esEnsayoOrbital(request),
    programas: programas.map(p => ({ ...Object.fromEntries(CAMPOS_PROGRAMA.map(k => [k, p[k] ?? null])), archivos: (p.archivos || []).filter(id => ids.has(id)) })),
    catalogo,
    datosDePrueba: request.headers.get('X-Data-Env') === 'dev',
    locutor: Boolean(locutor?.activo && locutor.voice_id),
    senal: { ...estadoOrbital(), disponible: false },
  };
});
