import { Activity, Headphones } from 'lucide-react';
import TrackQueue from '@/components/silicon/TrackQueue';
const health = [['Estado:', 'Diseño (sin transmisión)'], ['Automatización:', 'Sin conectar'], ['Programación:', 'De ejemplo'], ['Contenido:', 'Sin audio verificado']];
export default function RadioSidebar() {
  return <aside className="sb-radio-aside" aria-label="Estado y cola de la estación">
    <section className="sb-surface sb-side-panel"><h2 className="sb-panel-heading"><Activity />Salud de la señal</h2><ul className="sb-health">{health.map(([key, value]) => <li key={key}><i className="sb-dot" aria-hidden="true" /><span>{key}</span><span>{value}</span></li>)}</ul></section>
    <section className="sb-surface sb-side-panel"><h2 className="sb-panel-heading"><Headphones />DJ Astroturista</h2><p className="my-2 text-muted-foreground">Cola programada (ejemplo)</p><TrackQueue /></section>
  </aside>;
}