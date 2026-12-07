import { Link } from '@tanstack/react-router';
import { Radio, Headphones } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
export default function PodcastLibrary() {
  const { open } = useSilicon();
  return <section className="sb-library"><header><h1 className="sb-h1">A la carta (podcasts)</h1><p className="sb-lead">Solo se reproducen versiones aprobadas con derechos verificados.</p></header>
    <article className="sb-surface"><div className="sb-eyebrow">Archivo bajo demanda</div><h2 className="sb-h2">Gala de Arribo</h2><p>Máster documentado · 14:42</p><p className="sb-note">Pendiente de verificar el archivo y el permiso de distribución. El montaje V5 de 8:50 no sustituye al máster.</p><button type="button" className="sb-btn" onClick={() => open({ title: 'Gala de Arribo · sin audio disponible', description: 'La ficha documental no habilita la reproducción. No se ha cargado, sustituido ni publicado el máster.', items: ['Falta el original legible de 14:42 con su huella.', 'Falta la autorización de distribución y los consentimientos aplicables.'] })}><Headphones />Consultar disponibilidad</button></article>
    <Link to="/orbital-radio" className="sb-btn justify-self-start"><Radio />Volver a Orbital Radio</Link>
  </section>;
}