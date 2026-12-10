import { Radio, Signal } from 'lucide-react';

const SEÑAL = '/api/senal';

export default function EmisionPropia({ emision }) {
  const pistas = emision?.pistas ?? 0;
  const disponible = pistas > 0;
  const filas = [
    ['Flujo del motor propio', disponible ? SEÑAL : 'Sin catálogo autorizado'],
    ['Originales autorizados', pistas],
    ['Bloque según la parrilla', emision?.ahora || 'Sin bloque programado'],
    ['Distribución común', 'No verificada · este endpoint genera una secuencia para cada reproductor'],
    ['Prueba 24/7', 'Pendiente de sonda independiente y ensayo de 72 horas'],
  ];
  return <section className="sb-surface grid gap-3 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="sb-ctl-state"><i className="sb-led bg-amber text-amber" aria-hidden="true" />{disponible ? 'Disponible para escucha' : 'Sin material autorizado'}</span>
      <a className="sb-btn text-sm" href={SEÑAL} target="_blank" rel="noreferrer"><Signal className="h-4 w-4" />Escuchar secuencia individual</a>
    </div>
    <dl className="grid gap-1.5 text-sm">{filas.map(([k, v]) => <div key={k} className="grid gap-1 sm:grid-cols-[13rem_1fr]"><dt className="text-muted-foreground">{k}</dt><dd className="break-all">{String(v)}</dd></div>)}</dl>
    <p className="text-xs text-muted-foreground">El motor de la app encadena archivos autorizados por sesión del reproductor. El reintento es local y no demuestra continuidad para todos los oyentes, salida a Icecast ni una emisión 24/7.</p>
  </section>;
}
