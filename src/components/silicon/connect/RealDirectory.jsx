import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ShieldCheck } from 'lucide-react';
import { listDirectorio } from '@/lib/conexiones.functions';
import { listCapitulosPublicados } from '@/lib/podcast.functions';
import useMiRed from '@/hooks/use-mi-red';
import RealCompanyCard from '@/components/silicon/connect/RealCompanyCard';

export default function RealDirectory() {
  const load = useServerFn(listDirectorio);
  const query = useQuery({ queryKey: ['directorio-real'], queryFn: () => load() });
  const red = useMiRed();
  const loadCaps = useServerFn(listCapitulosPublicados);
  const caps = useQuery({ queryKey: ['capitulos-publicados'], queryFn: () => loadCaps() });
  const items = query.data ?? [];
  return <section className="mt-4 grid gap-3" aria-labelledby="dir-real">
    <header className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 id="dir-real" className="sb-h3 flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-mint" aria-hidden="true" />Startups verificadas</h2>
      <p className="sb-note">{query.isPending ? 'Cargando…' : `${items.length} aprobadas por la administración`}</p>
    </header>
    {query.isPending ? <p className="sb-note" role="status">Cargando el directorio…</p>
      : items.length ? <ul className="grid gap-3 lg:grid-cols-2">{items.map(f => <RealCompanyCard key={f.id} ficha={f} red={red} capitulo={caps.data?.find(c => c.ficha_id === f.id)} />)}</ul>
      : <div className="sb-empty"><p>Aún no hay startups aprobadas en el directorio.</p><p>Crea tu Passport y marca «Solicitar revisión» para aparecer aquí.</p><Link to="/mi-startup-passport" className="sb-small-btn mt-3">Crear mi Passport</Link></div>}
  </section>;
}