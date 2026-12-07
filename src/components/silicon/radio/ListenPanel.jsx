import { Radio } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import { REPRODUCTOR } from '@/lib/radio-constantes';

// Listener-facing status only. Technical health lives in the private Radio Operations Center.
export default function ListenPanel({ senal, catalogo }) {
  const { status } = useAudio();
  const emitiendo = senal.disponible || catalogo.length > 0;
  const filas = [
    ['Emisión', senal.disponible ? 'Señal común disponible' : emitiendo ? 'Parrilla continua desde la cabina' : 'En preparación', emitiendo],
    ['A la carta', catalogo.length ? `${catalogo.length} ${catalogo.length === 1 ? 'original autorizado' : 'originales autorizados'}` : 'Sin archivos todavía', catalogo.length > 0],
    ['Tu reproductor', REPRODUCTOR[status], status === 'playing'],
  ];
  return <section className="sb-surface sb-side-panel"><h2 className="sb-panel-heading"><Radio />Escuchar</h2>
    <ul className="sb-health">{filas.map(([k, v, ok]) => <li key={k}><i className={`sb-dot ${ok ? '!bg-mint' : '!bg-muted-foreground'}`} aria-hidden="true" /><span>{k}</span><span>{v}</span></li>)}</ul>
  </section>;
}