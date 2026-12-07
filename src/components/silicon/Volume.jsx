import { useRef } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
export default function Volume() {
  const { data, update } = useSilicon();
  const previous = useRef(75);
  const muted = data.volume === 0;
  return <div className="sb-volume"><button type="button" className="sb-icon" aria-label={muted ? 'Restablecer volumen' : 'Silenciar'} aria-pressed={muted} onClick={() => { if (!muted) previous.current = data.volume; update({ volume: muted ? previous.current : 0 }); }}>{muted ? <VolumeX /> : <Volume2 />}</button>
    <input aria-label="Volumen del reproductor" aria-valuetext={`${data.volume} por ciento`} type="range" min="0" max="100" value={data.volume} onChange={event => update({ volume: Number(event.target.value) })} />
  </div>;
}