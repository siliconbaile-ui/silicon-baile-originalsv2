import { Headphones } from 'lucide-react';
import TrackQueue from '@/components/silicon/TrackQueue';
import ListenPanel from '@/components/silicon/radio/ListenPanel';

export default function RadioSidebar({ data }) {
  return <aside className="sb-radio-aside" aria-label="Escucha y cola de la estación">
    <ListenPanel senal={data.senal} catalogo={data.catalogo} />
    <section className="sb-surface sb-side-panel"><h2 className="sb-panel-heading"><Headphones />DJ Astroturista</h2><p className="my-2 text-muted-foreground">Originales autorizados</p><TrackQueue catalogo={data.catalogo} /></section>
  </aside>;
}