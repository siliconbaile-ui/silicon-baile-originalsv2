import { createFileRoute } from '@tanstack/react-router';
import PodcastLibrary from '@/components/silicon/PodcastLibrary';
import { cargarPaginaEpisodios } from '@/lib/podcast.functions';
import { headFor } from '@/lib/silicon-data';
import { getRadioPublica } from '@/lib/radio-publica.functions';

export const Route = createFileRoute('/a-la-carta')({
  validateSearch: search => ({
    cursor: typeof search.cursor === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(search.cursor) ? search.cursor : undefined,
  }),
  loaderDeps: ({ search }) => ({ cursor: search.cursor }),
  loader: async ({ deps }) => {
    const [radio, pagina] = await Promise.all([getRadioPublica(), cargarPaginaEpisodios({ data: deps })]);
    return { catalogo: radio.catalogo, pagina, cursor: deps.cursor, datosDePrueba: radio.datosDePrueba };
  },
  head: headFor('A la carta'),
  component: ALaCartaPage,
});

function ALaCartaPage() {
  return <PodcastLibrary {...Route.useLoaderData()} />;
}