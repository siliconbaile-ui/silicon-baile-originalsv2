import { Link } from '@tanstack/react-router';
import { House, Rocket, Bot, Puzzle, Mic, Video, Radar, Monitor, Gem, ShieldCheck, BookMarked } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
const entries = [
  ['Orbital Radio', House, '/orbital-radio'], ['Startup Connect', Rocket, '/'], ['Agent Connect', Bot, '/agent-connect'], ['The Club', Puzzle, '/the-club'],
  ['Podcast Factory', Mic, null, 'Brief del capítulo', 'Prepara un brief de ejemplo. No se graba ni se genera audio.'],
  ['Meeting Studio', Video, null, 'Notas de la reunión', 'Acta de trabajo local, sin reunión real, grabación ni transcripción.'],
  ['Radar Editorial', Radar, null, 'Propuesta editorial', 'Anota un tema y su fuente para revisión. No se publica como noticia.'],
  ['DJ Astroturista', Monitor],
  ['Sponsor Center', Gem, null, 'Propuesta de auspicio', 'Redacta una propuesta de ejemplo. No se contrata ni se emite publicidad.'],
  ['Control interno', ShieldCheck, '/control'],
  ['Continuidad', BookMarked, '/continuidad'],
];
export default function Navigation({ active }) {
  const { close, open } = useSilicon();
  return <nav aria-label="Secciones de SiliconBaile" className="sb-nav">{entries.map(([name, Icon, to, field, description]) => {
    const cls = `sb-nav-item${name === active ? ' is-current' : ''}`;
    const children = <><Icon aria-hidden="true" /><span>{name}</span></>;
    return to ? <Link to={to} search={{}} key={name} className={cls} onClick={close} aria-current={name === active ? 'page' : undefined}>{children}</Link>
      : <button type="button" key={name} className={cls} onClick={() => open(field ? { kind: 'draft', title: name, field, description } : { kind: 'tracks', title: name, description: 'Cola programada (ejemplo). Selecciona una ficha para verla en el reproductor, sin iniciar audio.' })}>{children}</button>;
  })}</nav>;
}