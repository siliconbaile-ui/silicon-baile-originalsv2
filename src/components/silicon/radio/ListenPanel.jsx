import { useAudio } from '@/lib/audio-engine';
import { REPRODUCTOR } from '@/lib/radio-constantes';

// Listener-facing status only. Technical health lives in the private Radio Operations Center.
export default function ListenPanel({ senal, catalogo }) {
  const { status } = useAudio();
  const emitiendo = senal.state === 'live' && senal.disponible;
  const filas = [
    ['Emisión', emitiendo ? 'Señal común' : 'Sin señal en directo', emitiendo],
    ['A la carta', catalogo.length ? `${catalogo.length} ${catalogo.length === 1 ? 'original autorizado' : 'originales autorizados'}` : 'Sin archivos todavía', catalogo.length > 0],
    ['Tu reproductor', REPRODUCTOR[status], status === 'playing'],
  ];
  return <section className="sb-resumen-audio">
    {filas.map(([k, v, ok]) => <span key={k} data-ok={ok} title={k}>{v}</span>)}
  </section>;
}
