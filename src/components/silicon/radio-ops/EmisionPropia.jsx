import { Radio, Signal } from 'lucide-react';

const SEÑAL = '/api/senal';

export default function EmisionPropia({ emision }) {
  const pistas = emision?.pistas ?? 0;
  const alAire = pistas > 0;
  const filas = [
    ['Señal', SEÑAL],
    ['Originales autorizados', pistas],
    ['Bloque al aire', emision?.ahora || 'Fuera de parrilla: suena el catálogo completo'],
    ['Continuidad', 'Un solo flujo continuo: las pistas se encadenan sin cortes'],
  ];
  return <section className="sb-surface grid gap-3 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="sb-ctl-state"><i className={`sb-led ${alAire ? 'bg-mint text-mint' : 'bg-amber text-amber'}`} aria-hidden="true" />{alAire ? 'En el aire' : 'Sin material autorizado'}</span>
      <a className="sb-btn text-sm" href={SEÑAL} target="_blank" rel="noreferrer"><Signal className="h-4 w-4" />Abrir la señal</a>
    </div>
    <dl className="grid gap-1.5 text-sm">{filas.map(([k, v]) => <div key={k} className="grid gap-1 sm:grid-cols-[13rem_1fr]"><dt className="text-muted-foreground">{k}</dt><dd className="break-all">{String(v)}</dd></div>)}</dl>
    <p className="text-xs text-muted-foreground">La emisión la genera esta app: el mismo flujo que escucha el reproductor universal, sin servidor externo ni AutoDJ contratado. Si se cae la conexión, el reproductor reintenta y la estación sigue desde la cabina.</p>
  </section>;
}