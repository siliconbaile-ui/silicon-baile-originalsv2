import ContinuitySection from '@/components/silicon/continuity/ContinuitySection';
import Md from '@/components/silicon/continuity/Md';

export default function MasterArchiveSection({ record }) {
  if (!record) return null;
  return <ContinuitySection id="archivo-maestro" title="Archivo maestro 2027" note={`Referencia privada · Corte: ${record.fecha_corte}`}>
    <article className="sb-surface grid min-w-0 gap-6 rounded-xl p-4 md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] md:p-5">
      <div className="min-w-0">
        <p className="mb-2 font-mono text-xs text-primary">{record.clave}</p>
        <h3 className="mb-3 font-heading text-2xl">{record.titulo}</h3>
        <Md className="break-words">{record.evidencia_estado}</Md>
      </div>
      <div className="min-w-0 border-t border-border pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
        <h4 className="mb-3 font-heading text-lg">Accesos directos</h4>
        <Md>{record.punto_entrada}</Md>
        <p className="mt-4 border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground">{record.limite}</p>
      </div>
    </article>
    <details className="sb-surface rounded-xl">
      <summary className="cursor-pointer rounded-xl px-4 py-4 font-heading text-lg marker:text-primary md:px-5">Ficha técnica: arquitectura, voz y APIs</summary>
      <Md className="min-w-0 max-w-4xl break-words px-4 pb-5 md:px-5 [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:font-heading [&_h3]:text-xl [&_h3:first-child]:mt-0 [&_pre]:mb-4 [&_pre]:whitespace-pre-wrap [&_pre]:rounded-md [&_pre]:bg-well [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0">{record.contenido}</Md>
    </details>
  </ContinuitySection>;
}