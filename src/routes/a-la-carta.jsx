import { createFileRoute } from '@tanstack/react-router';
import PodcastLibrary from '@/components/silicon/PodcastLibrary';
import { cargarBibliotecaPodcasts } from '@/lib/podcast.functions';
import { headFor } from '@/lib/silicon-data';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';

const bibliotecaQuery = cursor => queryOptions({
  queryKey: ['biblioteca-podcasts', cursor ?? null],
  queryFn: () => cargarBibliotecaPodcasts({ data: { cursor } }),
  staleTime: 15_000,
});

export const Route = createFileRoute('/a-la-carta')({
  validateSearch: search => ({
    cursor: typeof search.cursor === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(search.cursor) ? search.cursor : undefined,
  }),
  loaderDeps: ({ search }) => ({ cursor: search.cursor }),
  loader: async ({ context, deps }) => { await context.queryClient.fetchQuery(bibliotecaQuery(deps.cursor)); },
  head: headFor('A la carta'),
  component: ALaCartaPage,
});

function ALaCartaPage() {
  const { cursor } = Route.useSearch();
  const { data } = useSuspenseQuery(bibliotecaQuery(cursor));
  return <PodcastLibrary {...data} />;
}
