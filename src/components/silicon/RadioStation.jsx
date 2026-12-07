import { Link } from '@tanstack/react-router';
import { Radio, TvMinimal } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
import { offline } from '@/lib/silicon-data';
import VinylScene from '@/components/silicon/VinylScene';
import RadioPrograms from '@/components/silicon/RadioPrograms';
import RadioSidebar from '@/components/silicon/RadioSidebar';
import ProgramSchedule from '@/components/silicon/ProgramSchedule';
import Transport from '@/components/silicon/Transport';
export default function RadioStation() {
  const { open } = useSilicon();
  return <section><header className="sb-radio-top"><div><h1 className="sb-h1">Orbital Radio 24/7</h1><p className="sb-lead">La estación latinoamericana de startups, tecnología y música.</p></div><span className="sb-status-off"><i className="sb-dot" aria-hidden="true" />Fuera del aire · entorno de diseño</span></header>
    <div className="sb-radio-grid"><div className="min-w-0"><VinylScene large /><RadioPrograms /></div><RadioSidebar /></div>
    <div className="sb-radio-actions"><Transport station /><div className="sb-radio-buttons"><button type="button" className="sb-primary" onClick={() => open(offline)}><Radio />Escuchar la estación</button><Link to="/a-la-carta" className="sb-btn"><TvMinimal />A la carta (podcasts)</Link></div></div>
    <ProgramSchedule />
  </section>;
}