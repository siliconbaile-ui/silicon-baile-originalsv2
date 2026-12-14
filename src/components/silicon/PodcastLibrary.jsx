import { Link } from '@tanstack/react-router';
import { Headphones, Play, Radio, Volume2 } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import { useSilicon } from '@/lib/silicon-session';
import { duracion } from '@/lib/radio-constantes';
import ElevenLabsStrip from '@/components/silicon/elevenlabs/ElevenLabsStrip';

export default function PodcastLibrary({ catalogo, pagina, cursor, datosDePrueba }) {
  const { open } = useSilicon();
  const { reproducir, current, status } = useAudio();
  const gala = catalogo.some(a => /gala de arribo/i.test(a.titulo));
  return <section className="sb-library"><header className="sb-biblioteca-top"><h1 className="sb-h1">A la carta</h1>
    <Link to="/orbital-radio" aria-label="Volver a Orbital Radio" className="sb-btn"><Radio />Volver a la radio</Link>
    <p className="sb-note">Pódcasts y originales con derechos verificados.</p></header>
    {datosDePrueba && <p className="sb-note"><strong>Catálogo de prueba</strong> · Para escuchar los originales de producción, desactiva «Datos de prueba» en la barra de vista previa de Base44.</p>}
    {(pagina.items.length > 0 || cursor || pagina.nextCursor) && <section className="grid gap-2" aria-label="Episodios publicados"><h2 className="sb-h2">Episodios publicados</h2>
      {pagina.items.map(c => <Link key={c.id} className="sb-btn justify-self-start" to="/episodios/$slug" params={{ slug: c.slug }}><Headphones />{c.title}</Link>)}
      {!pagina.items.length && <p className="sb-note">No hay episodios disponibles en esta página.</p>}
      <div className="flex flex-wrap gap-2">
        {cursor && <Link className="sb-small-btn" to="/a-la-carta" search={{}}>Primera página</Link>}
        {pagina.nextCursor && <Link className="sb-small-btn" to="/a-la-carta" search={{ cursor: pagina.nextCursor }}>Más episodios</Link>}
      </div>
    </section>}
    {catalogo.length ? catalogo.map((a, i) => <article key={a.id} className="sb-surface"><div className="sb-eyebrow">{a.coleccion || 'Archivo bajo demanda'}</div><h2 className="sb-h2">{a.titulo}</h2>
      <p>{[a.autoria, a.duracion ? duracion(a.duracion) : ''].filter(Boolean).join(' · ')}</p>{a.descripcion && <p className="sb-note">{a.descripcion}</p>}
      <button type="button" className="sb-primary" onClick={() => reproducir(catalogo, i)}>{current?.id === a.id && status === 'playing' ? <><Volume2 />Sonando</> : <><Play />Escuchar original</>}</button></article>)
      : !pagina.items.length && !cursor && !pagina.nextCursor && <p className="sb-empty">{datosDePrueba ? 'Este catálogo de prueba está vacío.' : 'Todavía no hay originales autorizados para escuchar a la carta.'}</p>}
    {!gala && <article className="sb-surface"><div className="sb-eyebrow">Archivo bajo demanda</div><h2 className="sb-h2">Gala de Arribo</h2><p>Máster documentado · 14:42</p><p className="sb-note">Pendiente de verificar el archivo y el permiso de distribución. El montaje V5 de 8:50 no sustituye al máster.</p><button type="button" className="sb-btn" onClick={() => open({ title: 'Gala de Arribo · sin audio disponible', description: 'La ficha documental no habilita la reproducción. No se ha cargado, sustituido ni publicado el máster.', items: ['Falta el original legible de 14:42 con su huella.', 'Falta la autorización de distribución y los consentimientos aplicables.'] })}><Headphones />Consultar disponibilidad</button></article>}
    <ElevenLabsStrip texto="Las versiones habladas del catálogo se producen con ElevenCreative y su transcripción con ElevenAPI." />
  </section>;
}
