import { useMutation } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { CircleCheck, Loader2, X } from 'lucide-react';
import { resolverSolicitudAccesoClub } from '@/lib/club.functions';

export default function ClubAccessReview({ solicitudes = [] }) {
  const router = useRouter();
  const resolver = useServerFn(resolverSolicitudAccesoClub);
  const mutation = useMutation({
    mutationFn: ({ id, decision }) => resolver({ data: { id, decision } }),
    onSuccess: () => router.invalidate(),
  });
  const ocupado = id => mutation.isPending && mutation.variables?.id === id;
  return <section className="grid gap-3" aria-labelledby="club-review-title">
    <header><p className="sb-eyebrow">The Club · acceso privado</p><h2 id="club-review-title" className="sb-h2">Solicitudes de acceso · {solicitudes.length}</h2><p className="sb-note">Revisa el Startup Passport compartido expresamente por la persona. Aprobar habilita la experiencia del Club, pero no acredita identidad legal.</p></header>
    {mutation.error && <p className="text-sm text-destructive" role="alert">No se pudo resolver la solicitud.</p>}
    {mutation.data?.estado === 'obsoleta' && <p className="sb-note" role="status">No se aprobó: el Passport cambió después del consentimiento. La persona debe enviar una nueva solicitud.</p>}
    {!solicitudes.length ? <p className="sb-empty">No hay solicitudes pendientes.</p> : solicitudes.map(solicitud => <article key={solicitud.id} className="sb-surface grid gap-3 p-4 md:grid-cols-[1fr_auto] md:items-start">
      <div className="grid gap-1"><h3 className="sb-h3">{solicitud.nombre}</h3><p className="sb-note">{solicitud.user_name || 'Titular'} · {solicitud.user_email}</p><p className="sb-note">{[solicitud.pais, solicitud.sector, solicitud.etapa].filter(Boolean).join(' · ')}{solicitud.sitio_web ? ` · ${solicitud.sitio_web}` : ''}</p><p className="text-sm">{solicitud.actividad}</p><p className="text-xs text-muted-foreground">Solicitud de cuenta autenticada · {new Date(solicitud.momento).toLocaleString('es-CL', { timeZone: 'America/Santiago' })}</p></div>
      <div className="flex flex-wrap gap-2"><button type="button" className="sb-primary" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: solicitud.id, decision: 'aprobada' })}>{ocupado(solicitud.id) ? <Loader2 className="animate-spin" /> : <CircleCheck />}Aprobar acceso</button><button type="button" className="sb-btn" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: solicitud.id, decision: 'rechazada' })}><X />Rechazar</button></div>
    </article>)}
  </section>;
}
