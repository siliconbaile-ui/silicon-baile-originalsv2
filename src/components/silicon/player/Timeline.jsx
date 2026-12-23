import { useAudio } from '@/lib/audio-engine';
import { REPRODUCTOR, duracion } from '@/lib/radio-constantes';

export default function Timeline() {
  const { current, status, time, duration, seek, vozBloquea } = useAudio();
  const live = current?.kind === 'senal';
  const pct = !live && duration ? Math.min(100, (time / duration) * 100) : 0;
  const reloj = !current ? '--:--' : live ? 'Directo' : `${duracion(time)} / ${duration ? duracion(duration) : '--:--'}`;
  return <span className="sb-idle-timeline sb-timeline">
    <span className="sb-meter-caption"><span>{REPRODUCTOR[status]}{live && status === 'playing' ? ' · señal propia' : ''}</span><span>{reloj}</span></span>
    <span className="sb-meter-slot"><span className="sb-meter-fill" style={{ width: `${pct}%` }} /></span>
    {current && !live && duration > 0 && <input type="range" className="sb-seek" min={0} max={Math.floor(duration)} step={1} value={Math.min(Math.floor(time), Math.floor(duration))}
      onChange={e => seek(Number(e.target.value))} disabled={vozBloquea} aria-label="Posición de reproducción" aria-valuetext={`${duracion(time)} de ${duracion(duration)}`} />}
    <span className="sb-meter-scale" />
  </span>;
}