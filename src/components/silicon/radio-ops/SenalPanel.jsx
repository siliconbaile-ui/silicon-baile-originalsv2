import { Radio } from 'lucide-react';
import OpsForbidden from '@/components/silicon/radio-ops/OpsForbidden';
import EmisionPropia from '@/components/silicon/radio-ops/EmisionPropia';

export default function SenalPanel({ data }) {
  if (data.forbidden) return <OpsForbidden />;
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <EmisionPropia emision={data.emision} />
    <section className="sb-surface grid content-start gap-2 p-5">
      <h2 className="sb-panel-heading"><Radio />Cómo suena</h2>
      <p className="text-sm text-muted-foreground">El endpoint propio prioriza los archivos del bloque programado y luego recorre el resto del catálogo autorizado por sesión. Esta ruta no inserta locuciones entre pistas ni demuestra una señal central continua.</p>
      <p className="text-sm text-muted-foreground">Para sumar material, impórtalo en Archivos y publícalo en la parrilla desde Programas. Lo que no esté autorizado y en catálogo nunca entra a la señal.</p>
    </section>
  </div>;
}
