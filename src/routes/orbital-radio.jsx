import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import RadioStation from '@/components/silicon/RadioStation';
import { headFor } from '@/lib/silicon-data';
import { estacionPublicaQuery } from '@/lib/radio-publica-query';

export const Route = createFileRoute('/orbital-radio')({
  loader: async ({ context }) => { await context.queryClient.fetchQuery(estacionPublicaQuery); },
  head: headFor('Orbital Radio'),
  component: OrbitalRadioPage,
});

function OrbitalRadioPage() {
  const { data } = useSuspenseQuery(estacionPublicaQuery);
  return <RadioStation data={data} />;
}
