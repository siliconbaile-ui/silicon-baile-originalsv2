import { Link } from '@tanstack/react-router';
import { LogIn } from 'lucide-react';
import useMiRed from '@/hooks/use-mi-red';
import { useAuth } from '@/lib/AuthContext';
import ConexionRow from '@/components/silicon/connect/ConexionRow';

export default function RealRelations({ requests }) {
  const red = useMiRed();
  const { user, isLoadingAuth, query } = red;
  const { navigateToLogin } = useAuth();
  if (isLoadingAuth || (user && query.isPending)) return <p className="sb-note mt-3" role="status">Cargando tus conexiones…</p>;
  if (!user) return <div className="sb-empty mt-3"><p>Inicia sesión para ver tus solicitudes y conexiones reales.</p><button type="button" className="sb-small-btn mt-3" onClick={() => navigateToLogin()}><LogIn />Iniciar sesión</button></div>;
  if (query.isError) return <div className="sb-empty mt-3" role="alert">
    <p>No pudimos cargar tus conexiones.</p>
    <button type="button" className="sb-small-btn mt-3" onClick={() => query.refetch()}>Reintentar</button>
  </div>;
  const all = query.data.conexiones;
  const groups = requests
    ? [['Recibidas', all.filter(c => !c.enviada && c.estado === 'pendiente')], ['Enviadas', all.filter(c => c.enviada && c.estado === 'pendiente')]]
    : [['Conexiones activas', all.filter(c => c.estado === 'aceptada')]];
  const vacio = groups.every(([, rows]) => !rows.length);
  return <section className="mt-3 grid gap-4" aria-live="polite">
    {vacio ? <div className="sb-empty"><p>{requests ? 'No tienes solicitudes pendientes.' : 'Aún no tienes conexiones aceptadas.'}</p><p>{query.data.ficha ? 'Busca una startup verificada en el directorio.' : 'Tu Passport debe estar aprobado para conectar.'}</p><Link to={query.data.ficha ? '/' : '/mi-startup-passport'} className="sb-small-btn mt-3">{query.data.ficha ? 'Ir al directorio' : 'Mi Startup Passport'}</Link></div>
      : groups.filter(([, rows]) => rows.length).map(([title, rows]) => <div key={title} className="grid gap-2"><h2 className="sb-eyebrow">{title} · {rows.length}</h2>{rows.map(c => <ConexionRow key={c.id} conexion={c} refresh={red.refresh} />)}</div>)}
  </section>;
}