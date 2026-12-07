import { createFileRoute } from '@tanstack/react-router';
import RadioStation from '@/components/silicon/RadioStation';
import { headFor } from '@/lib/silicon-data';
import { getRadioPublica } from '@/lib/radio-publica.functions';

export const Route = createFileRoute('/orbital-radio')({ loader: () => getRadioPublica(), head: headFor('Orbital Radio'), component: OrbitalRadioPage });

function OrbitalRadioPage() {
  return <RadioStation data={Route.useLoaderData()} />;
}