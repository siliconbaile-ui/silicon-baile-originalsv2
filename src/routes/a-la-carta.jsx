import { createFileRoute } from '@tanstack/react-router';
import PodcastLibrary from '@/components/silicon/PodcastLibrary';
import { headFor } from '@/lib/silicon-data';
import { getRadioPublica } from '@/lib/radio-publica.functions';

export const Route = createFileRoute('/a-la-carta')({ loader: () => getRadioPublica(), head: headFor('A la carta'), component: ALaCartaPage });

function ALaCartaPage() {
  return <PodcastLibrary catalogo={Route.useLoaderData().catalogo} />;
}