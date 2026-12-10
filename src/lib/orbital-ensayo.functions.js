import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { respuestaEnsayoOrbital } from '@/lib/orbital-ensayo.server';

export const pedirEnsayoOrbital = createServerFn({ method: 'GET' })
  .inputValidator(data => data)
  .handler(({ data, context }) => respuestaEnsayoOrbital(getRequest(), context, {
    segmento: data?.segmento ?? null,
    session: data?.sesion ?? null,
    drill: data?.fallo ?? null,
  }));
