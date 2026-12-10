import { Link } from '@tanstack/react-router';
import { Radio, RotateCcw, TvMinimal } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import VinylScene from '@/components/silicon/VinylScene';
import Timeline from '@/components/silicon/player/Timeline';
import Transport from '@/components/silicon/Transport';
import Volume from '@/components/silicon/Volume';

export default function PlayerBar({ room = false }) {
  const { current, status, error, reintentar, locucion } = useAudio();
  const linea = status === 'error' ? error : locucion ? `Locución · ${locucion}` : current ? [current.titulo, current.autoria].filter(Boolean).join(' · ') : 'Sin audio en reproducción';
  return <footer className="sb-player" aria-label="Reproductor de SiliconBaile Originals">
    <div className="sb-now"><VinylScene /><div className="min-w-0"><strong>SILICONBAILE ORIGINALS</strong>
      <small aria-live="polite" className={status === 'error' ? '!text-destructive' : ''}>{linea}</small>
      {status === 'error' && <button type="button" className="sb-ctl-link inline-flex items-center gap-1" onClick={reintentar}><RotateCcw className="h-3 w-3" />Reintentar</button>}
    </div></div>
    <div className="sb-player-middle"><Transport /><div className="sb-bar-wave content-center"><Timeline /></div></div>
    <Volume />
    {room && <div className="sb-mode-links"><Link to="/orbital-radio" className="sb-primary sb-small-btn"><Radio />Orbital Radio</Link><Link to="/a-la-carta" className="sb-small-btn"><TvMinimal />A la carta</Link></div>}
  </footer>;
}