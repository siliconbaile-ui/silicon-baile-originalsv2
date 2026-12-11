import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { construirParrilla } from '@/lib/orbital-parrilla';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';
import { estadoOrbital } from '@/lib/escucha-publica.server';
import { catalogoRadio } from '@/lib/catalogo-radio.server';

const CAMPOS_PROGRAMA = ['id', 'nombre', 'descripcion', 'conduccion', 'dias', 'hora_inicio', 'hora_fin', 'tono', 'modalidad'];

export const getRadioPublica = createServerFn({ method: 'GET' }).handler(async ({ context }) => {
  const e = context.getBase44().asServiceRole.entities;
  const [programas, catalogo, [locutor]] = await Promise.all([
    e.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 100, 0, [...CAMPOS_PROGRAMA, 'archivos']),
    catalogoRadio(e),
    e.LocutorConfig.list('-updated_date', 1, 0, ['activo', 'voice_id']),
  ]);
  const ids = new Set(catalogo.map(a => a.id));
  const request = getRequest();
  return {
    slots: construirParrilla(programas),
    ensayoOrbital: esRamaConDatosDePrueba(request),
    programas: programas.map(p => ({ ...Object.fromEntries(CAMPOS_PROGRAMA.map(k => [k, p[k] ?? null])), archivos: (p.archivos || []).filter(id => ids.has(id)) })),
    catalogo,
    datosDePrueba: request.headers.get('X-Data-Env') === 'dev',
    locutor: Boolean(locutor?.activo && locutor.voice_id),
    senal: { ...estadoOrbital(), disponible: false },
  };
});
