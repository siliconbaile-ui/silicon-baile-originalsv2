import { createFileRoute } from '@tanstack/react-router';
import PodcastLibrary from '@/components/silicon/PodcastLibrary';
import { listCapitulosPublicados } from '@/lib/podcast.functions';
import { headFor } from '@/lib/silicon-data';
import { getRadioPublica } from '@/lib/radio-publica.functions';

export const Route = createFileRoute('/a-la-carta')({
  loader: async () => {
    const [radio, publicados] = await Promise.all([getRadioPublica(), listCapitulosPublicados()]);
    const capitulos = publicados.filter(c => c.detalleDisponible).map(c => ({ id: c.id, titulo: c.titulo }));
    return { catalogo: radio.catalogo, capitulos };
  },
  head: headFor('A la carta'),
  component: ALaCartaPage,
});

function ALaCartaPage() {
  return <PodcastLibrary {...Route.useLoaderData()} />;
}