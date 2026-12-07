import { Link } from '@tanstack/react-router';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import ProduccionRow from '@/components/silicon/podcast/ProduccionRow';

export default function ProduccionPanel({ data }) {
  if (data.forbidden) return <section className="sb-empty flex items-center gap-3"><ShieldAlert className="h-5 w-5 text-primary" />La producción de capítulos es solo para administración.</section>;
  return <div className="mx-auto grid max-w-5xl gap-5 pb-12">
    <Link to="/control" className="sb-small-btn justify-self-start"><ArrowLeft />Control interno</Link>
    <header><p className="sb-eyebrow">Podcast Factory · P4</p><h1 className="sb-h2">Producción de capítulos</h1>
      <p className="sb-note">Escribe el guion, asigna un original autorizado y envía la versión al titular. Solo una versión aprobada por el titular y con su startup en el directorio se puede publicar.</p>
      {!data.archivos.length && <p className="mt-2 text-sm text-amber">No hay originales autorizados. Impórtalos y verifica sus derechos en Radio Ops → Archivos.</p>}
    </header>
    {data.capitulos.length ? data.capitulos.map(c => <ProduccionRow key={`${c.id}-${c.updated_date}`} capitulo={c} archivos={data.archivos} />) : <div className="sb-empty">Aún no hay briefs.</div>}
  </div>;
}