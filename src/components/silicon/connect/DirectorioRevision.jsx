import { Link, useRouter } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, Loader2, ShieldAlert } from 'lucide-react';
import { aprobarFicha, retirarFicha } from '@/lib/conexiones.functions';
import ClubAccessReview from '@/components/silicon/connect/ClubAccessReview';

export default function DirectorioRevision({ data }) {
  const router = useRouter();
  const aprobar = useServerFn(aprobarFicha);
  const retirar = useServerFn(retirarFicha);
  const mutation = useMutation({ mutationFn: ({ tipo, id }) => (tipo === 'aprobar' ? aprobar({ data: { passport_id: id } }) : retirar({ data: { id } })), onSuccess: () => router.invalidate() });
  if (data.forbidden) return <section className="sb-empty flex items-center gap-3"><ShieldAlert className="h-5 w-5 text-primary" />La revisión del directorio es solo para administración.</section>;
  const busy = id => mutation.isPending && mutation.variables?.id === id;
  return <div className="mx-auto grid max-w-5xl gap-5 pb-12">
    <Link to="/control" className="sb-small-btn justify-self-start"><ArrowLeft />Control interno</Link>
    <header><p className="sb-eyebrow">Startup Connect · P3</p><h1 className="sb-h2">Revisión del directorio</h1><p className="sb-note">Passports cuyo titular pidió aparecer. Al aprobar se publica una copia; si el titular edita su Passport, vuelve a aprobar para actualizarla.</p></header>
    {mutation.error && <p className="text-destructive" role="alert">{mutation.error.message}</p>}
    {!data.items.length ? <div className="sb-empty">No hay Passports esperando revisión.</div> : data.items.map(p => {
      const publicada = p.ficha?.estado === 'publicada';
      return <article key={p.id} className="sb-surface grid gap-3 p-4 md:grid-cols-[1fr_auto] md:items-start">
        <div><h2 className="sb-h3">{p.nombre}</h2><p className="sb-note">{[p.pais, p.sector, p.etapa].filter(Boolean).join(' · ')}{p.sitio_web ? ` · ${p.sitio_web}` : ''}</p><p className="mt-2 text-sm">{p.actividad}</p>{p.busca && <p className="mt-1 text-sm text-muted-foreground">Busca: {p.busca}</p>}
          <p className="mt-2 text-xs text-muted-foreground">{publicada ? (p.cambios ? 'Publicada · el titular hizo cambios después de la aprobación' : 'Publicada') : p.ficha ? 'Retirada' : 'Pendiente de revisión'}</p></div>
        <div className="flex flex-wrap gap-2">
          {(!publicada || p.cambios) && <button type="button" className="sb-primary" disabled={busy(p.id)} onClick={() => mutation.mutate({ tipo: 'aprobar', id: p.id })}>{busy(p.id) && <Loader2 className="animate-spin" />}{publicada ? 'Aprobar cambios' : 'Aprobar'}</button>}
          {publicada && <button type="button" className="sb-small-btn" disabled={busy(p.ficha.id)} onClick={() => mutation.mutate({ tipo: 'retirar', id: p.ficha.id })}>Retirar del directorio</button>}
        </div>
      </article>;
    })}
    <ClubAccessReview solicitudes={data.solicitudesClub} />
  </div>;
}
