import { Link } from '@tanstack/react-router';
import { Radio, TvMinimal } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import VinylScene from '@/components/silicon/VinylScene';
import RadioPrograms from '@/components/silicon/RadioPrograms';
import RadioSidebar from '@/components/silicon/RadioSidebar';
import ProgramSchedule from '@/components/silicon/ProgramSchedule';
import Transport from '@/components/silicon/Transport';
import ElevenLabsStrip from '@/components/silicon/elevenlabs/ElevenLabsStrip';
import EnsayoOrbital from '@/components/silicon/radio/EnsayoOrbital';
import DjBooth from '@/components/silicon/DjBooth';
import { ahoraChile, programaEn } from '@/lib/radio-constantes';

export default function RadioStation({ data }) {
  const { escucharSenal, current, status, toggle } = useAudio();
  const programaActual = programaEn(data.programas, ahoraChile().minuto);
  const escuchaActiva = !!current && ['playing', 'loading', 'buffering', 'paused'].includes(status);
  const estado = status === 'paused' && current ? 'En pausa en este dispositivo'
    : status === 'playing' && current ? `Reproduciendo ${current.kind === 'senal' ? 'la señal' : 'un original'} en este dispositivo`
      : ['loading', 'buffering'].includes(status) && current ? 'Conectando con el audio…'
        : status === 'error' && current ? 'No se pudo reproducir el audio'
          : data.catalogo.length ? 'Fuera del aire · catálogo autorizado disponible'
            : 'Fuera del aire · sin material autorizado';
  return <section><header className="sb-radio-top"><div><h1 className="sb-h1">Orbital Radio</h1><p className="sb-lead">La estación latinoamericana de startups, tecnología y música.</p></div><span className="sb-status-off"><i className="sb-dot" aria-hidden="true" />{estado}</span></header>
    <div className="sb-radio-grid"><div className="min-w-0"><VinylScene large /><RadioPrograms programas={data.programas} slots={data.slots} /></div><RadioSidebar data={data} /></div>
    {data.ensayoOrbital && <EnsayoOrbital />}
    <div className="mt-6"><DjBooth catalogo={data.catalogo} programaActual={programaActual} /></div>
    <div className="sb-radio-actions"><Transport station /><div className="sb-radio-buttons"><button type="button" className="sb-primary" disabled={!escuchaActiva && !data.senal.disponible && !data.catalogo.length} onClick={() => (escuchaActiva ? toggle() : escucharSenal(data.senal))}><Radio />{status === 'paused' && current ? 'Reanudar escucha' : escuchaActiva ? 'Pausar escucha' : 'Escuchar catálogo autorizado'}</button><Link to="/a-la-carta" className="sb-btn"><TvMinimal />A la carta (podcasts)</Link></div></div>
    <ProgramSchedule programas={data.programas} slots={data.slots} />
    <ElevenLabsStrip texto="La locución, la música y la voz de los agentes de Orbital Radio se generan con ElevenLabs." />
  </section>;
}
