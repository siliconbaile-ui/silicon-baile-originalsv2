import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Hand, Loader2, X } from 'lucide-react';
import { solicitarTurnoClub, retirarTurnoClub } from '@/lib/club.functions';
import useClubRoom from '@/components/silicon/club/useClubRoom';

export default function ClubTurnControls() {
  const room = useClubRoom();
  const cache = useQueryClient();
  const pedir = useServerFn(solicitarTurnoClub);
  const retirar = useServerFn(retirarTurnoClub);
  const mutation = useMutation({
    mutationFn: ({ id }) => id ? retirar({ data: { id } }) : pedir(),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['club-room'] }),
  });
  if (room.isPending) return <p className="sb-note" role="status">Cargando la cola de turnos…</p>;
  if (room.isError) return <p className="text-sm text-destructive" role="alert">No pudimos consultar la mesa.</p>;
  if (room.data.moderador) return <p className="sb-note">Estás en modo moderación. Los turnos de participantes se gestionan en “Cola de invitados”.</p>;
  const turno = room.data.turnos.find(item => item.id === room.data.miTurno);
  return <div className="grid gap-2">
    {!turno && <button type="button" className="sb-primary" disabled={mutation.isPending} onClick={() => mutation.mutate({})}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <Hand />}Solicitar turno de texto</button>}
    {turno?.estado === 'pendiente' && <div className="flex flex-wrap items-center gap-2"><p className="sb-note" role="status">Solicitud recibida · esperando a moderación</p><button type="button" className="sb-small-btn" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: turno.id })}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <X />}Retirar solicitud</button></div>}
    {turno?.estado === 'en_turno' && <p className="sb-chip justify-self-start" role="status"><Hand className="h-4 w-4" />Tu turno de texto está activo</p>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message || 'No se pudo actualizar tu turno.'}</p>}
  </div>;
}
