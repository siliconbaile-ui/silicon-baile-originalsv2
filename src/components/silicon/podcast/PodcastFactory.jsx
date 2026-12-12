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
    : !query.data.passport ? <div className="sb-empty"><p>El capítulo se produce a partir de tu Startup Passport.</p><Link to="/mi-startup-passport" className="sb-small-btn mt-3">Crear mi Passport</Link></div>
    : <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <BriefForm startup={query.data.passport.nombre} onCreated={refresh} />
      <section className="grid content-start gap-3" aria-labelledby="mis-capitulos"><h2 id="mis-capitulos" className="sb-h3">Mis capítulos</h2>
        {query.data.capitulos.length ? query.data.capitulos.map(c => <CapituloCard key={c.id} capitulo={c} onChange={refresh} />) : <p className="sb-note">Aún no has enviado ningún brief.</p>}
      </section>
    </div>;
  return <div className="mx-auto grid max-w-6xl gap-6 pb-12">
    <header className="grid gap-2"><p className="sb-eyebrow">Podcast Factory</p><h1 className="sb-h1">La historia de tu empresa</h1>
      <p className="sb-lead max-w-3xl">Envía un brief. Producción prepara el guion y una versión con un original autorizado. Tú la apruebas antes de que se publique en el directorio.</p>
      <p className="sb-note max-w-3xl">El equipo puede producir el guion con voces de ElevenLabs o usar una grabación original con derechos verificados.</p>
      <div className="flex flex-wrap items-center gap-3">
        <ElevenLabsCredit label="Producción de voz" />
        {user?.role === 'admin' && <Link className="sb-btn" to="/control/podcasts"><AudioLines />Producción de capítulos</Link>}
      </div>
    </header>{body}
  </div>;
}
