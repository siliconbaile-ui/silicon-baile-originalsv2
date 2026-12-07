import { ShieldAlert } from 'lucide-react';
import Md from '@/components/silicon/continuity/Md';
import ContinuitySection from '@/components/silicon/continuity/ContinuitySection';
import ProjectMap from '@/components/silicon/continuity/ProjectMap';
import SourcesTable from '@/components/silicon/continuity/SourcesTable';
import DossierSection from '@/components/silicon/continuity/DossierSection';
import MasterArchiveSection from '@/components/silicon/continuity/MasterArchiveSection';
import BitacoraSection from '@/components/silicon/continuity/BitacoraSection';

const card = 'sb-surface rounded-xl p-4 md:p-5';
const sections = [['bitacora', 'Bitácora'], ['archivo-maestro', 'Archivo maestro 2027'], ['colaborar', 'Forma de colaborar'], ['mapa', 'Mapa inicial'], ['relaciones', 'Relaciones'], ['retomar', 'Estado para retomar'], ['dossier', 'Dossier v4.1'], ['procedencia', 'Procedencia'], ['registro', 'Cómo continuar'], ['pendiente', 'Cobertura pendiente']];

export default function ContinuityPage({ data }) {
  if (data.forbidden) return <section className="sb-empty flex items-center gap-3"><ShieldAlert className="h-5 w-5 text-primary" />El Centro de continuidad es solo para administración.</section>;
  const archive = data.items.find(item => item.tipo === 'estado' && item.clave === 'SB-DRIVE-MASTER-006');
  const of = tipo => data.items.filter(item => item.tipo === tipo && item !== archive);
  const links = sections.filter(([id]) => id !== 'archivo-maestro' || archive);
  const intro = of('intro')[0];
  return <div className="mx-auto grid max-w-6xl gap-10 pb-12">
    <header className="grid gap-3">
      <p className="sb-eyebrow">Índice privado · cobertura inicial y ampliable</p>
      <h1 className="sb-h1">{intro?.titulo ?? 'Centro de continuidad'}</h1>
      <Md className="max-w-4xl text-base">{intro?.contenido}</Md>
      <nav aria-label="Secciones del índice" className="flex flex-wrap gap-2">{links.map(([id, label]) => <a key={id} href={`#${id}`} className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground hover:border-primary/60 hover:text-foreground">{label}</a>)}</nav>
    </header>
    <ContinuitySection id="bitacora" title="Bitácora" note="Se registra sola cada vez que cambia el estado de un componente o una capacidad. Hora de Santiago.">
      <BitacoraSection key={`${data.bitacora.items[0]?.id ?? 'vacia'}-${data.bitacora.items.length}`} initial={data.bitacora} />
    </ContinuitySection>
    <MasterArchiveSection record={archive} />
    <ContinuitySection id="colaborar" title="Forma de colaborar">{of('principio').map(item => <Md key={item.id} className={card}>{item.contenido}</Md>)}</ContinuitySection>
    <ContinuitySection id="mapa" title="Mapa inicial del trabajo"><ProjectMap items={of('proyecto')} /></ContinuitySection>
    <ContinuitySection id="relaciones" title="Relaciones que conviene conservar">
      <div className="grid gap-3 md:grid-cols-2">{of('relacion').map(item => <article key={item.id} className={card}><h3 className="mb-2 font-heading text-lg text-primary">{item.titulo}</h3><Md>{item.contenido}</Md></article>)}</div>
    </ContinuitySection>
    <ContinuitySection id="retomar" title="Estado para retomar" note="Cada ficha separa lo instruido, lo propuesto, lo observado y lo probado.">
      {of('estado').map(item => <article key={item.id} className={card}><div className="mb-3 flex flex-wrap items-baseline gap-3"><h3 className="font-heading text-xl">{item.titulo}</h3>{item.clave && <span className="font-mono text-xs text-primary">{item.clave}</span>}</div><Md>{item.contenido}</Md></article>)}
    </ContinuitySection>
    <ContinuitySection id="dossier" title="Dossier ejecutivo v4.1" note="Documento de trabajo del 7 de diciembre de 2026."><DossierSection items={of('dossier')} /></ContinuitySection>
    <ContinuitySection id="procedencia" title="Procedencia y vigencia"><SourcesTable items={of('fuente')} /></ContinuitySection>
    <ContinuitySection id="registro" title="Cómo continuar el registro">{of('metodo').map(item => <Md key={item.id} className={card}>{item.contenido}</Md>)}</ContinuitySection>
    <ContinuitySection id="pendiente" title="Cobertura pendiente">{of('pendiente').map(item => <Md key={item.id} className={card}>{item.contenido}</Md>)}</ContinuitySection>
  </div>;
}