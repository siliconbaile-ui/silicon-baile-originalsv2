import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, Loader2, Mail, X } from 'lucide-react';
import { responderConexion } from '@/lib/conexiones.functions';

const fecha = iso => new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Santiago' });

export default function ConexionRow({ conexion: c, refresh }) {
  const respond = useServerFn(responderConexion);
  const mutation = useMutation({ mutationFn: decision => respond({ data: { id: c.id, decision } }), onSuccess: refresh });
  const boton = (decision, Icon, label, primary) => <button type="button" className={primary ? 'sb-primary' : 'sb-small-btn'} disabled={mutation.isPending} onClick={() => mutation.mutate(decision)}>
    {mutation.isPending && mutation.variables === decision ? <Loader2 className="animate-spin" /> : <Icon />}{label}</button>;
  return <article className="sb-surface grid gap-2 p-4">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="sb-h3">{c.otra.nombre}</h3><span className="sb-note">{c.enviada ? 'Enviada' : 'Recibida'} el {fecha(c.fecha)}</span></div>
    {c.mensaje && <p className="text-sm leading-relaxed">«{c.mensaje}»</p>}
    {c.estado === 'aceptada' && c.contacto && <a className="sb-small-btn justify-self-start" href={`mailto:${c.contacto}`}><Mail />{c.contacto}</a>}
    {c.estado === 'aceptada' && <div className="flex">{boton('revocar', X, 'Retirar consentimiento')}</div>}
    {c.estado === 'pendiente' && <div className="flex flex-wrap gap-2">
      {c.enviada ? boton('retirada', X, 'Retirar solicitud') : <>{boton('aceptada', Check, 'Aceptar y compartir mi correo', true)}{boton('rechazada', X, 'Rechazar')}</>}
    </div>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
  </article>;
}