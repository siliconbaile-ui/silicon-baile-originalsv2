import { Link } from '@tanstack/react-router';
import { Radio, TvMinimal } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import VinylScene from '@/components/silicon/VinylScene';
import RadioPrograms from '@/components/silicon/RadioPrograms';
import RadioSidebar from '@/components/silicon/RadioSidebar';
import ProgramSchedule from '@/components/silicon/ProgramSchedule';
import Transport from '@/components/silicon/Transport';
import ElevenLabsStrip from '@/components/silicon/elevenlabs/ElevenLabsStrip';

export default function RadioStation({ data }) {
  const { escucharSenal, current, status } = useAudio();
  const alAire = current?.kind === 'senal' && status === 'playing';
  const estado = alAire ? 'En el aire · señal común' : data.senal.disponible ? 'Señal común disponible' : 'Fuera del aire · señal continua en preparación';
  return <section><header className="sb-radio-top"><div><h1 className="sb-h1">Orbital Radio</h1><p className="sb-lead">La estación latinoamericana de startups, tecnología y música.</p></div><span className="sb-status-off"><i className="sb-dot" aria-hidden="true" />{estado}</span></header>
    <div className="sb-radio-grid"><div className="min-w-0"><VinylScene large /><RadioPrograms programas={data.programas} /></div><RadioSidebar data={data} /></div>
    <div className="sb-radio-actions"><Transport station /><div className="sb-radio-buttons"><button type="button" className="sb-primary" onClick={() => escucharSenal(data.senal)}><Radio />Escuchar la estación</button><Link to="/a-la-carta" className="sb-btn"><TvMinimal />A la carta (podcasts)</Link></div></div>
    <ProgramSchedule programas={data.programas} />
    <ElevenLabsStrip texto="La locución, la música y la voz de los agentes de Orbital Radio se generan con ElevenLabs." />
  </section>;
}