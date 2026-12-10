import { useAudio } from '@/lib/audio-engine';
import { duracion } from '@/lib/radio-constantes';

export default function TrackQueue({ catalogo, limite }) {
  const { estacion, reproducir, current } = useAudio();
  const items = catalogo ?? estacion.catalogo;
  if (!items.length) return <p className="sb-note">{catalogo || estacion.lista ? 'Aún no hay archivos originales autorizados en la cola.' : 'Cargando la cola…'}</p>;
  return <ol className="sb-track-list">{items.slice(0, limite ?? items.length).map((a, i) => <li key={a.id}><button type="button" aria-pressed={current?.id === a.id} onClick={() => reproducir(items, i)}>
    <span>{String(i + 1).padStart(2, '0')}</span><span className="min-w-0 flex-1 truncate !text-foreground">{a.titulo}</span><time>{a.duracion ? duracion(a.duracion) : '--:--'}</time>
  </button></li>)}</ol>;
}