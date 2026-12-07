import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/lib/AuthContext';
import { solicitarConexion } from '@/lib/conexiones.functions';

export default function ConnectRequestForm({ ficha, red, onDone }) {
  const { navigateToLogin } = useAuth();
  const send = useServerFn(solicitarConexion);
  const [mensaje, setMensaje] = useState('');
  const [consiento, setConsiento] = useState(false);
  const mutation = useMutation({
    mutationFn: () => send({ data: { para_ficha_id: ficha.id, mensaje, consentimiento: true } }),
    onSuccess: async () => { toast.success(`Solicitud enviada a ${ficha.nombre}.`); await red.refresh(); onDone(); },
  });
  if (!red.user) return <div className="grid gap-2"><p className="sb-note">Inicia sesión para solicitar una conexión.</p><button type="button" className="sb-small-btn justify-self-start" onClick={() => navigateToLogin()}><LogIn />Iniciar sesión</button></div>;
  if (red.query.isPending) return <p className="sb-note" role="status">Comprobando tu Passport…</p>;
  if (!red.query.data?.ficha) return <p className="sb-note">Tu startup necesita estar aprobada en el directorio para conectar. <Link to="/mi-startup-passport" className="text-primary underline">Revisa tu Passport</Link>.</p>;
  return <form className="grid gap-3" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
    <label className="sb-field">Mensaje para {ficha.nombre} (opcional)<textarea rows={3} maxLength={400} value={mensaje} onChange={e => setMensaje(e.target.value)} placeholder="Por qué quieres conectar" /></label>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 size-4 accent-primary" checked={consiento} onChange={e => setConsiento(e.target.checked)} />Si {ficha.nombre} acepta, ambas partes verán el correo de contacto de la otra.</label>
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    <button type="submit" className="sb-primary justify-self-start" disabled={!consiento || mutation.isPending}>{mutation.isPending && <Loader2 className="animate-spin" />}Enviar solicitud</button>
  </form>;
}