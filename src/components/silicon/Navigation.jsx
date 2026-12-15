import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { LayoutGrid } from 'lucide-react';
import { AudioLines, Rocket, Bot, Puzzle, Mic, Video, Radar, Monitor, Gem, Clapperboard, Share2, SlidersHorizontal, ShieldCheck, BookMarked } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
const entries = [
  ['Servicios', Gem, '/servicios'], ['Orbital Radio', AudioLines, '/orbital-radio'], ['Startup Connect', Rocket, '/'], ['Agent Connect', Bot, '/agent-connect'], ['The Club', Puzzle, '/the-club'],
  ['Podcast Factory', Mic, '/podcast-factory'],
  ['Meeting Studio', Video, '/meeting-studio'],
  ['Radar Editorial', Radar, null, 'Propuesta editorial', 'Anota un tema y su fuente para revisión. No se publica como noticia.'],
  ['DJ Astroturista', Monitor],
  ['Sponsor Center', Gem, null, 'Propuesta de auspicio', 'Redacta una propuesta de ejemplo. No se contrata ni se emite publicidad.'],
  ['Creative Studio', Clapperboard, null, 'Brief creativo', 'Cinema & Creative Studio: biblioteca patrimonial, storyboard y Voice Lab. La voz se trabajará solo con ElevenLabs; aquí no se genera ni procesa audio.'],
  ['Distribution Center', Share2, null, 'Plan de distribución', 'Enlaces, tarjetas, RSS y suscripciones. Anota dónde distribuir un capítulo aprobado; desde aquí no se publica nada.'],
  ['Radio Ops', SlidersHorizontal, '/radio-ops'],
  ['Control interno', ShieldCheck, '/control'],
  ['Continuidad', BookMarked, '/continuidad'],
];
const radioSections = [
  ['Emisión y directo', ['Orbital Radio', 'DJ Astroturista', 'Radio Ops', 'Continuidad']],
  ['Estudio y creación', ['Podcast Factory', 'Meeting Studio', 'Creative Studio', 'Radar Editorial']],
  ['Conexiones', ['Startup Connect', 'Agent Connect', 'The Club']],
  ['Gestión y control', ['Servicios', 'Sponsor Center', 'Distribution Center', 'Control interno']],
];
const entryByName = new Map(entries.map(entry => [entry[0], entry]));

const frecuentes = ['Servicios', 'Orbital Radio', 'Agent Connect', 'Podcast Factory', 'Startup Connect', 'The Club'];
export default function Navigation({ active, completo = false }) {
  const { close, open } = useSilicon();
  const [grupo, seleccionar] = useState(() => Math.max(0,radioSections.findIndex(([, names]) => names.includes(active))));
  function renderEntry([name, Icon, to, field, description]) {
    const cls = `sb-nav-item${name === active ? ' is-current' : ''}`;
    const children = <><Icon aria-hidden="true" /><span>{name}</span></>;
    return to ? <Link to={to} search={{}} key={name} className={cls} onClick={close} aria-current={name === active ? 'page' : undefined}>{children}</Link>
      : <button type="button" key={name} className={cls} onClick={() => open(field ? { kind: 'draft', title: name, field, description } : { kind: 'tracks', title: name, description: 'Originales autorizados de SiliconBaile. Selecciona uno para escucharlo en el reproductor.' })}>{children}</button>;
  }

  const nombres = frecuentes.includes(active) ? frecuentes : [...frecuentes.slice(0,4), active];
  return <nav aria-label="Secciones de SiliconBaile" className="sb-nav">
    {completo ? <>
      <div className="sb-familias" role="group" aria-label="Tipo de actividad">
        {radioSections.map(([label],i)=><button key={label} aria-pressed={grupo===i} onClick={()=>seleccionar(i)}>{label}</button>)}
      </div>
      <div className="sb-familia-lista">{radioSections[grupo][1].map(name=>renderEntry(entryByName.get(name)))}</div>
    </> : <>
      {nombres.map(name => renderEntry(entryByName.get(name)))}
      <button type="button" className="sb-nav-item sb-todas" onClick={()=>open({kind:'menu',title:'Secciones',description:'Elige una actividad para continuar.'})}>
        <LayoutGrid aria-hidden="true" /><span>Más secciones</span>
      </button>
    </>}
  </nav>;
}

