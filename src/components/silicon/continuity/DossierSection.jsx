import { FileText } from 'lucide-react';
import Md from '@/components/silicon/continuity/Md';

export default function DossierSection({ items }) {
  const [cover, ...chapters] = items;
  if (!cover) return null;
  return <div className="grid gap-4">
    <article className="sb-surface grid gap-4 rounded-xl p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
      <div className="min-w-0">
        <p className="font-mono text-xs text-primary">{cover.clave}</p>
        <h3 className="mb-3 font-heading text-2xl">{cover.titulo}</h3>
        <Md>{cover.contenido}</Md>
      </div>
      {cover.archivo_url && <a href={cover.archivo_url} target="_blank" rel="noopener noreferrer" className="sb-primary whitespace-nowrap"><FileText className="h-4 w-4" />Abrir el PDF</a>}
    </article>
    <div className="grid gap-3 md:grid-cols-2">{chapters.map(item => <article key={item.id} className={`sb-surface rounded-xl p-4 md:p-5 ${item.clave === 'vigencia' ? 'border-primary/60 md:col-span-2' : ''}`}>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary">{item.alias}</p>
      <h3 className="mb-2 font-heading text-xl">{item.titulo}</h3>
      <Md className="text-sm">{item.contenido}</Md>
    </article>)}</div>
  </div>;
}