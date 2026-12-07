import { Link } from '@tanstack/react-router';
import { Radio, TvMinimal } from 'lucide-react';
import { tracks } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
import VinylScene from '@/components/silicon/VinylScene';
import IdleTimeline from '@/components/silicon/IdleTimeline';
import Transport from '@/components/silicon/Transport';
import Volume from '@/components/silicon/Volume';
export default function PlayerBar({ room = false }) {
  const { data } = useSilicon();
  return <footer className="sb-player" aria-label="Reproductor de SiliconBaile Originals"><div className="sb-now"><VinylScene /><div><strong>SILICONBAILE ORIGINALS</strong><small aria-live="polite">{tracks[data.track] ? `${tracks[data.track][0]} · Sin audio` : 'Señal pendiente de activar'}</small></div></div>
    <div className="sb-player-middle"><Transport /><div className="sb-bar-wave content-center"><IdleTimeline /></div></div><Volume />
    {room && <div className="sb-mode-links"><Link to="/orbital-radio" className="sb-primary sb-small-btn"><Radio />Orbital Radio</Link><Link to="/a-la-carta" className="sb-small-btn"><TvMinimal />A la carta</Link></div>}
  </footer>;
}