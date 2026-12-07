import { Play, SkipBack, SkipForward, Repeat2 } from 'lucide-react';
import { tracks, offline } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function Transport({ station = false }) {
  const { data, update, open } = useSilicon();
  const step = direction => update(old => {
    const next = old.track < 0 ? (direction > 0 ? 0 : tracks.length - 1) : old.track + direction;
    return { track: old.repeat ? (next + tracks.length) % tracks.length : Math.max(0, Math.min(tracks.length - 1, next)) };
  });
  return <div className="sb-transport" aria-label="Controles del reproductor">
    {station && <button type="button" className={`sb-icon ${data.repeat ? 'text-primary' : ''}`} aria-label="Repetir la cola de ejemplo al llegar al final" aria-pressed={data.repeat} onClick={() => update({ repeat: !data.repeat })}><Repeat2 /></button>}
    <button type="button" className="sb-icon" aria-label="Ficha anterior de la cola" onClick={() => step(-1)}><SkipBack /></button>
    <button type="button" className="sb-play" aria-label="Escuchar: consultar disponibilidad de la señal" onClick={() => open(data.track < 0 ? offline : { title: tracks[data.track][0], description: 'Esta pista de ejemplo no tiene un archivo verificado. La estación permanece fuera del aire.' })}><Play /></button>
    <button type="button" className="sb-icon" aria-label="Ficha siguiente de la cola" onClick={() => step(1)}><SkipForward /></button>
  </div>;
}