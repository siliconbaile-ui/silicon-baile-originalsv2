import { Loader2, Mic, Pause, Play, Repeat2, SkipBack, SkipForward } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
import { useAudio } from '@/lib/audio-engine';

export default function Transport({ station = false }) {
  const { data, update } = useSilicon();
  const { current, status, toggle, step, cola, estacion, dj, repetirDj, vozBloquea } = useAudio();
  const repetir=dj?dj.bucle:data.repeat;
  const busy = status === 'loading' || status === 'buffering';
  const activo = busy || status === 'playing';
  const vacio = !current && !estacion.senal.disponible && !estacion.catalogo.length;
  const navegable = cola.items.length > 1 || (repetir && cola.items.length > 0);
  return <div className="sb-transport" aria-label="Controles del reproductor" title={vozBloquea?'Audio en pausa durante la llamada privada':undefined}>
    {station && <button type="button" className={`sb-icon ${repetir ? 'text-primary' : ''}`} aria-label="Repetir la cola al llegar al final" aria-pressed={repetir} disabled={vozBloquea} onClick={dj ? repetirDj : () => update({ repeat: !data.repeat })}><Repeat2 /></button>}
    {station && estacion.locutor && <button type="button" className={`sb-icon ${data.locutor === true ? 'text-primary' : ''}`} aria-label="Escuchar presentaciones disponibles" aria-pressed={data.locutor === true} onClick={() => update({ locutor: !data.locutor })}><Mic /></button>}
    <button type="button" className="sb-icon disabled:opacity-40" aria-label="Pista anterior" disabled={vozBloquea||!navegable} onClick={() => step(-1)}><SkipBack /></button>
    <button type="button" className="sb-play" disabled={vozBloquea||vacio} title={vozBloquea?'Audio en pausa durante la llamada privada':vacio?'Sin audio disponible':undefined} aria-label={activo ? 'Pausar' : 'Reproducir'} aria-busy={busy} onClick={toggle}>{busy ? <Loader2 className="animate-spin" /> : activo ? <Pause /> : <Play />}</button>
    <button type="button" className="sb-icon disabled:opacity-40" aria-label="Pista siguiente" disabled={vozBloquea||!navegable} onClick={() => step(1)}><SkipForward /></button>
  </div>;
}
