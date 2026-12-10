import { queryOptions } from '@tanstack/react-query';
import { getRadioPublica } from '@/lib/radio-publica.functions';

export const estacionPublicaQuery = queryOptions({
  queryKey: ['estacion-publica'],
  queryFn: () => getRadioPublica(),
  staleTime: 15_000,
});
