import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { signInWithProvider } from '@/lib/authMfaFlow';
import { GoogleIcon } from '@/components/auth/GoogleIcon';
import { useServerFn } from '@tanstack/react-start';
import { LogIn } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { getMyPassport } from '@/lib/passport.functions';
import PassportForm from '@/components/silicon/PassportForm';
import ClubPassportRequest from '@/components/silicon/passport/ClubPassportRequest';

export default function PassportGate() {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const load = useServerFn(getMyPassport);
  const [error, setError] = useState('');
  const query = useQuery({ queryKey: ['my-passport', user?.id], queryFn: () => load(), enabled: !!user });
  if (isLoadingAuth || (user && query.isPending)) return <p className="sb-note mt-3" role="status">Cargando tu Startup Passport…</p>;
  if (!user) return <section className="sb-form">
    <h2 className="sb-h2">Mi Startup Passport</h2>
    <p className="sb-note">Inicia sesión para crear la ficha de tu startup. Queda privada y la recuperas desde cualquier dispositivo.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="sb-primary" onClick={() => signInWithProvider('google', window.location.href).catch(e => setError(e.message || 'No se pudo entrar con Google.'))}><GoogleIcon className="h-4 w-4" />Crear con Google</button>
      <button type="button" className="sb-btn" onClick={() => navigateToLogin()}><LogIn className="h-4 w-4" />Otro método</button>
    </div>
    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
  </section>;
  return <div className="grid gap-4"><PassportForm key={query.data?.updated_date ?? 'nuevo'} passport={query.data} onSaved={() => query.refetch()} /><ClubPassportRequest passport={query.data} /></div>;
}
