import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { Pause, Play } from 'lucide-react';
import { leerEpisodioPublico } from '@/lib/podcast.functions';
import { useAudio } from '@/lib/audio-engine';
import { duracion } from '@/lib/radio-constantes';

export const Route = createFileRoute('/episodios/$slug')({
  loader: async ({ params }) => {
    const episodio = await leerEpisodioPublico({ data: params });
    if (!episodio) throw notFound();
    return episodio;
  },
  component: Episodio,
});

function Episodio() {
  const ep = Route.useLoaderData();
  const { reproducir, current, status, toggle } = useAudio();
  const url = new URL(ep.enclosureUrl);
  const archivoId = url.pathname.split('/').pop();
  const seleccionado = current?.version === ep.versionId && current?.id === archivoId;
  const sonando = seleccionado && ['playing', 'loading', 'buffering'].includes(status);
  const escuchar = () => seleccionado ? toggle() : reproducir([{ id: archivoId, titulo: ep.title, version: ep.versionId,
    duracion: ep.durationMs / 1000, rutaAudio: url.pathname + url.search }]);
  return <article className="sb-surface grid max-w-3xl gap-4 p-6">
    <Link className="sb-ctl-link" to="/a-la-carta">A la carta</Link>
    <h1 className="sb-h1">{ep.title}</h1>
    <p className="sb-note"><time dateTime={ep.publishedAt}>{new Intl.DateTimeFormat('es-CL', { dateStyle: 'long', timeZone: 'America/Santiago' }).format(new Date(ep.publishedAt))}</time> · {duracion(ep.durationMs / 1000)}{ep.language !== 'und' ? ' · ' + ep.language : ''}</p>
    {ep.summary && <p>{ep.summary}</p>}
    <button type="button" className="sb-primary justify-self-start" onClick={escuchar}>{sonando ? <Pause /> : <Play />}{sonando ? 'Pausar episodio' : 'Escuchar episodio'}</button>
  </article>;
}
