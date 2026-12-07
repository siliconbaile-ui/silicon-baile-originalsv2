import { createServerFn } from '@tanstack/react-start';
import { requireUser } from '@/lib/auth-middleware';

// Private health summary of the station for the Radio Operations Center.
export const getOpsResumen = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true };
  const e = context.getBase44().entities;
  const [senales, programas, borradores, suspendidos, archivos, autorizados, enCatalogo, reproducidos, abiertas, eventos] = await Promise.all([
    e.SenalRadio.list('-updated_date', 1),
    e.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 200),
    e.ProgramaRadio.count({ estado: 'borrador' }),
    e.ProgramaRadio.count({ estado: 'suspendido' }),
    e.ArchivoAudio.count({}),
    e.ArchivoAudio.count({ derechos: 'autorizado' }),
    e.ArchivoAudio.count({ en_catalogo: true }),
    e.ArchivoAudio.count({ reproduccion_verificada_en: { $exists: true } }),
    e.EventoEstacion.count({ estado: 'abierta' }),
    e.EventoEstacion.list('-momento', 8),
  ]);
  return { forbidden: false, senal: senales[0] ?? null, programas, eventos, conteos: { borradores, suspendidos, archivos, autorizados, en_catalogo: enCatalogo, reproducidos, abiertas } };
});