import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { CircleCheck, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { miElegibilidadClub } from '@/lib/club.functions';
import MeetingRoom from '@/components/silicon/MeetingRoom';

function AccesoPendiente({ estado }) {
  const titulo = estado === 'sin_passport' ? 'Completa tu Startup Passport'
    : estado === 'en_revision' ? 'Tu Passport está en revisión'
      : estado === 'rechazada' ? 'Tu solicitud necesita cambios'
      : estado === 'cambios_pendientes' ? 'Tu Passport necesita una nueva revisión'
        : 'Solicita acceso a The Club';
  const descripcion = estado === 'sin_passport'
    ? 'Para entrar a The Club, primero necesitamos un Startup Passport asociado a tu cuenta.'
    : estado === 'en_revision'
      ? 'La administración está revisando tu solicitud privada. Puedes volver cuando termine.'
      : estado === 'rechazada'
        ? 'Revisa la respuesta en Mi Startup Passport. Puedes corregir la información y volver a solicitar acceso.'
      : estado === 'cambios_pendientes'
        ? 'Editaste tu Passport después de la aprobación. Solicita una nueva revisión privada para recuperar el acceso.'
        : 'La administración debe revisar tu Startup Passport. La aprobación de acceso no equivale a una verificación legal de identidad.';
  return <section className="sb-surface mx-auto grid max-w-2xl gap-4 p-6" aria-labelledby="club-acceso-titulo">
    <ShieldCheck className="h-8 w-8 text-primary" aria-hidden="true" />
    <div className="grid gap-2"><h1 id="club-acceso-titulo" className="sb-h2">{titulo}</h1><p className="sb-note">{descripcion}</p></div>
    {estado !== 'en_revision' && <Link to="/mi-startup-passport" className="sb-primary justify-self-start">{estado === 'cambios_pendientes' || estado === 'rechazada' ? 'Revisar mi Passport' : 'Abrir Mi Startup Passport'}</Link>}
  </section>;
}

export default function ClubAccessGate() {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const cargar = useServerFn(miElegibilidadClub);
  const query = useQuery({ queryKey: ['club-eligibility', user?.id], queryFn: () => cargar(), enabled: !!user, staleTime: 30_000 });

  if (isLoadingAuth || (user && query.isPending)) return <p className="sb-note p-6" role="status"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Verificando el acceso de tu Startup Passport…</p>;
  if (!user) return <section className="sb-surface mx-auto grid max-w-2xl gap-4 p-6"><ShieldCheck className="h-8 w-8 text-primary" aria-hidden="true" /><div className="grid gap-2"><h1 className="sb-h2">The Club</h1><p className="sb-note">Inicia sesión, completa tu Startup Passport y solicita una revisión privada de acceso.</p></div><button type="button" className="sb-primary justify-self-start" onClick={navigateToLogin}><LogIn />Iniciar sesión</button></section>;
  if (query.isError) return <p className="sb-surface p-5 text-sm text-destructive" role="alert">No pudimos confirmar el estado de tu Passport. Intenta nuevamente.</p>;
  const esModerador = query.data?.estado === 'moderador';
  if (query.data?.estado !== 'aprobado' && !esModerador) return <AccesoPendiente estado={query.data?.estado} />;

  return <div className="grid gap-3">
    <p className="sb-chip justify-self-start" role="status"><CircleCheck className="h-4 w-4" />{esModerador ? 'Moderación de The Club' : `Acceso aprobado por administración · ${query.data.startup}`}</p>
    <p className="sb-note">{esModerador ? 'El modo de administración permite moderar la cola y los turnos de texto.' : 'La aprobación de acceso no valida identidad legal. Los turnos y mensajes de texto se comparten entre personas aprobadas; no hay canal de voz, grabación ni emisión de audio.'}</p>
    <MeetingRoom club />
  </div>;
}
