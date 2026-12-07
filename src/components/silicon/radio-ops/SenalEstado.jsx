import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Activity, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { verificarSenal } from '@/lib/radio-senal.functions';
import { SENAL_DOT, SENAL_ESTADO } from '@/lib/radio-constantes';
import { fechaCorta, horaSantiago } from '@/lib/fechas';

export default function SenalEstado({ senal }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const estado = senal?.estado ?? 'sin_configurar';
  const verificar = async () => {
    setBusy(true); setError('');
    try { const r = await verificarSenal(); toast[r.estado === 'verificada' ? 'success' : 'error'](r.estado === 'verificada' ? 'Señal verificada' : 'La señal no pasó la verificación'); await router.invalidate(); }
    catch (err) { setError(err.message || 'No se pudo verificar.'); } finally { setBusy(false); }
  };
  const filas = senal?.ultima_verificacion ? [['Última verificación', `${fechaCorta(senal.ultima_verificacion)}, ${horaSantiago(senal.ultima_verificacion)}`], ['Resultado', senal.detalle_verificacion], ['Oyentes informados', senal.oyentes ?? 'Sin dato'], ['Sonando según la estación', senal.ahora_suena || 'Sin dato'], ['CORS para navegadores', senal.cors_ok ? 'Correcto' : 'Falta']] : [];
  return <section className="sb-surface grid gap-3 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="sb-ctl-state"><i className={`sb-led ${SENAL_DOT[estado]}`} aria-hidden="true" />{SENAL_ESTADO[estado]}</span>
      <button type="button" className="sb-btn text-sm" disabled={busy || estado === 'sin_configurar'} onClick={verificar}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}Verificar ahora</button>
    </div>
    {filas.length ? <dl className="grid gap-1.5 text-sm">{filas.map(([k, v]) => <div key={k} className="grid gap-1 sm:grid-cols-[13rem_1fr]"><dt className="text-muted-foreground">{k}</dt><dd>{String(v)}</dd></div>)}</dl>
      : <p className="text-sm text-muted-foreground">Todavía no se ha verificado ninguna señal externa. La estación ya emite en continuo desde la cabina con la parrilla y el catálogo autorizado; este montaje solo agrega un servidor externo para muchos oyentes a la vez, y nada se ofrece hasta que una verificación real confirme audio y CORS.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </section>;
}