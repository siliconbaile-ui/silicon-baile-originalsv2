import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AudioLines, LogIn } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { listMisCapitulos } from '@/lib/podcast.functions';
import BriefForm from '@/components/silicon/podcast/BriefForm';
import CapituloCard from '@/components/silicon/podcast/CapituloCard';
import ElevenLabsCredit from '@/components/silicon/elevenlabs/ElevenLabsCredit';

export default function PodcastFactory() {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const load = useServerFn(listMisCapitulos);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['mis-capitulos', user?.id], queryFn: () => load(), enabled: !!user });
  const refresh = () => client.invalidateQueries({ queryKey: ['mis-capitulos'] });
  const body = isLoadingAuth || (user && query.isPending) ? <p className="sb-note" role="status">Cargando tus capítulos…</p>
    : !user ? <div className="sb-empty"><p>Inicia sesión para pedir el capítulo de tu startup.</p><button type="button" className="sb-small-btn mt-3" onClick={() => navigateToLogin()}><LogIn />Iniciar sesión</button></div>
    : query.isError || !query.data ? <div className="sb-empty" role="alert">No pudimos abrir tus capítulos. <button className="sb-small-btn" onClick={()=>query.refetch()}>Reintentar</button></div>
    : !query.data.passport ? <div className="sb-empty"><p>El capítulo se produce a partir de tu Startup Passport.</p><Link to="/mi-startup-passport" className="sb-small-btn mt-3">Crear mi Passport</Link></div>
    : <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <BriefForm startup={query.data.passport.nombre} onCreated={refresh} />
      <section className="grid content-start gap-3" aria-labelledby="mis-capitulos"><h2 id="mis-capitulos" className="sb-h3">Mis capítulos</h2>
        {query.data.capitulos.length ? query.data.capitulos.map(c => <CapituloCard key={c.id} capitulo={c} onChange={refresh} />) : <p className="sb-note">Aún no has enviado ningún brief.</p>}
      </section>
    </div>;
  return <div className="sb-fabrica mx-auto grid max-w-6xl gap-4">
    <header className="grid gap-2"><h1 className="sb-h1">Crear un pódcast</h1>
      <p className="sb-note max-w-3xl">Envía tu idea para preparar el guion y el audio. Tú apruebas la versión antes de publicarla.</p>
      <div className="flex flex-wrap items-center gap-3">
        <ElevenLabsCredit label="Producción de voz" />
        {user?.role === 'admin' && <Link className="sb-btn" to="/control/podcasts"><AudioLines />Producción de capítulos</Link>}
      </div>
    </header>{body}
  </div>;
}
