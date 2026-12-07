import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { getMyPassport } from '@/lib/passport.functions';
import PassportForm from '@/components/silicon/PassportForm';

export default function PassportGate() {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const load = useServerFn(getMyPassport);
  const query = useQuery({ queryKey: ['my-passport', user?.id], queryFn: () => load(), enabled: !!user });
  if (isLoadingAuth || (user && query.isPending)) return <p className="sb-note mt-3" role="status">Cargando tu Startup Passport…</p>;
  if (!user) return <section className="sb-form">
    <h2 className="sb-h2">Mi Startup Passport</h2>
    <p className="sb-note">Inicia sesión para crear la ficha de tu startup. Queda privada y la recuperas desde cualquier dispositivo.</p>
    <button type="button" className="sb-primary justify-self-start" onClick={() => navigateToLogin()}><LogIn className="h-4 w-4" />Iniciar sesión</button>
  </section>;
  return <PassportForm key={query.data?.updated_date ?? 'nuevo'} passport={query.data} onSaved={() => query.refetch()} />;
}