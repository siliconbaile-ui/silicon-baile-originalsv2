import { Link } from '@tanstack/react-router';
import { Headphones, Play, Radio, Volume2 } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import { useSilicon } from '@/lib/silicon-session';
import { duracion } from '@/lib/radio-constantes';
import ElevenLabsStrip from '@/components/silicon/elevenlabs/ElevenLabsStrip';

export default function PodcastLibrary({ catalogo, capitulos }) {
  const { open } = useSilicon();
  const { reproducir, current, status } = useAudio();
  const gala = catalogo.some(a => /gala de arribo/i.test(a.titulo));
  return <section className="sb-library"><header><h1 className="sb-h1">A la carta (podcasts)</h1><p className="sb-lead">Solo se reproducen originales con derechos verificados, tal como fueron entregados.</p></header>
    {capitulos.length > 0 && <section className="grid gap-2"><h2 className="sb-h2">Episodios publicados</h2>
      {capitulos.map(c => <Link key={c.id} className="sb-btn justify-self-start" to="/episodios/$slug" params={{ slug: c.id }}><Headphones />{c.titulo}</Link>)}</section>}
    {catalogo.length ? catalogo.map((a, i) => <article key={a.id} className="sb-surface"><div className="sb-eyebrow">{a.coleccion || 'Archivo bajo demanda'}</div><h2 className="sb-h2">{a.titulo}</h2>
      <p>{[a.autoria, a.duracion ? duracion(a.duracion) : ''].filter(Boolean).join(' · ')}</p>{a.descripcion && <p className="sb-note">{a.descripcion}</p>}
      <button type="button" className="sb-primary" onClick={() => reproducir(catalogo, i)}>{current?.id === a.id && status === 'playing' ? <><Volume2 />Sonando</> : <><Play />Escuchar original</>}</button></article>)
      : !capitulos.length && <p className="sb-empty">Todavía no hay originales autorizados para escuchar a la carta.</p>}
    {!gala && <article className="sb-surface"><div className="sb-eyebrow">Archivo bajo demanda</div><h2 className="sb-h2">Gala de Arribo</h2><p>Máster documentado · 14:42</p><p className="sb-note">Pendiente de verificar el archivo y el permiso de distribución. El montaje V5 de 8:50 no sustituye al máster.</p><button type="button" className="sb-btn" onClick={() => open({ title: 'Gala de Arribo · sin audio disponible', description: 'La ficha documental no habilita la reproducción. No se ha cargado, sustituido ni publicado el máster.', items: ['Falta el original legible de 14:42 con su huella.', 'Falta la autorización de distribución y los consentimientos aplicables.'] })}><Headphones />Consultar disponibilidad</button></article>}
    <ElevenLabsStrip texto="Las versiones habladas del catálogo se producen con ElevenCreative y su transcripción con ElevenAPI." />
    <Link to="/orbital-radio" className="sb-btn justify-self-start"><Radio />Volver a Orbital Radio</Link>
  </section>;
}