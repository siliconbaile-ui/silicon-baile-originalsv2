import { Link } from '@tanstack/react-router';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { estadoElevenLabs } from '@/lib/elevenlabs.functions';
import { estadoEstudioPodcast } from '@/lib/podcast-bloques.functions';
import { useAuth } from '@/lib/AuthContext';
import ProduccionRow from '@/components/silicon/podcast/ProduccionRow';

export default function ProduccionPanel({ data }) {
  const loadEl = useServerFn(estadoElevenLabs);
  const cargarEstudio = useServerFn(estadoEstudioPodcast);
  const { user } = useAuth();
  const estudio = useQuery({
    queryKey: ['podcast-estudio', user?.id], queryFn: () => cargarEstudio(),
    enabled: !data.forbidden && user?.role === 'admin', retry: false, refetchOnWindowFocus: false, gcTime: 0,
  });
  const el = useQuery({ queryKey: ['elevenlabs-estado'], queryFn: () => loadEl(), enabled: !data.forbidden });
  const voces = el.data?.voces ?? [];
  if (data.forbidden) return <section className="sb-empty flex items-center gap-3"><ShieldAlert className="h-5 w-5 text-primary" />La producción de capítulos es solo para administración.</section>;
  return <div className="mx-auto grid max-w-5xl gap-5 pb-12">
    <Link to="/control" className="sb-small-btn justify-self-start"><ArrowLeft />Control interno</Link>
    <header><p className="sb-eyebrow">Podcast Factory · P4</p><h1 className="sb-h2">Producción de capítulos</h1>
      <p className="sb-note">Escribe el guion, asigna un original autorizado y envía la versión al titular. Solo una versión aprobada por el titular y con su startup en el directorio se puede publicar.</p>
      {!data.archivos.length && <p className="mt-2 text-sm text-amber">No hay originales autorizados. Impórtalos y verifica sus derechos en Radio Ops → Archivos.</p>}
    </header>
    {estudio.isError && <p className="sb-note" role="alert">No se pudo consultar el estudio de dos voces. <button type="button" className="underline" onClick={() => estudio.refetch()}>Volver a consultar</button></p>}
    {data.capitulos.length ? data.capitulos.map(c => <ProduccionRow key={`${c.id}-${c.updated_date}`} capitulo={c} archivos={data.archivos} voces={voces}
      estudio={estudio.data?.habilitado ? estudio.data : null} />) : <div className="sb-empty">Aún no hay briefs.</div>}
  </div>;
}
