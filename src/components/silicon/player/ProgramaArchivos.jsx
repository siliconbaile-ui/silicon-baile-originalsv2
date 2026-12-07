import { Play } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import { duracion } from '@/lib/radio-constantes';

export default function ProgramaArchivos({ programa }) {
  const { estacion, reproducir } = useAudio();
  const items = (programa.archivos || []).map(id => estacion.catalogo.find(a => a.id === id)).filter(Boolean);
  if (!items.length) return <p className="sb-note">Este bloque todavía no tiene archivos originales autorizados para escuchar a la carta.</p>;
  return <div className="grid gap-2">
    <p className="sb-ctl-label">Escuchar a la carta</p>
    {items.map((a, i) => <button key={a.id} type="button" className="sb-btn justify-between text-sm" onClick={() => reproducir(items, i)}>
      <span className="flex items-center gap-2"><Play className="h-4 w-4" />{a.titulo}</span><time className="font-mono text-xs">{a.duracion ? duracion(a.duracion) : '--:--'}</time>
    </button>)}
  </div>;
}