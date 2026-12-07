import { tracks } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function TrackQueue() {
  const { data, update, open } = useSilicon();
  return <ol className="sb-track-list">{tracks.map(([name, duration], i) => <li key={name}><button type="button" aria-pressed={data.track === i} onClick={() => {
    update({ track: i });
    open({ title: name, description: 'Pista de ejemplo de DJ Astroturista. Seleccionada para consultar; no hay un archivo de audio autorizado para reproducir.', items: [`Posición en la cola: ${String(i + 1).padStart(2, '0')}`, `Duración de referencia: ${duration}`] });
  }}><span>{String(i + 1).padStart(2, '0')}</span>{name}<time>{duration}</time></button></li>)}</ol>;
}