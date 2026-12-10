import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CircleCheck, Hand, Loader2 } from 'lucide-react';
import { moderarTurnoClub } from '@/lib/club.functions';
import useClubRoom from '@/components/silicon/club/useClubRoom';

export default function ClubLiveQueue() {
  const room = useClubRoom();
  const cache = useQueryClient();
  const moderar = useServerFn(moderarTurnoClub);
  const mutation = useMutation({
    mutationFn: ({ id, decision }) => moderar({ data: { id, decision } }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['club-room'] }),
  });
  if (room.isPending) return <p className="sb-note" role="status">Cargando la cola compartida…</p>;
  if (room.isError) return <p className="text-sm text-destructive" role="alert">No pudimos cargar la cola compartida.</p>;
  const turnos = room.data.turnos;
  return <div className="grid gap-3">
    <p className="sb-note">La cola es compartida y se actualiza cada cinco segundos. Solo la moderación concede el turno de texto; no habilita audio ni emisión.</p>
    {!turnos.length ? <p className="sb-empty">No hay turnos pendientes ni activos.</p> : <ol className="sb-list">{turnos.map((turno, index) => <li key={turno.id} className="flex flex-wrap items-center justify-between gap-2">
      <span><strong className="mr-2 text-primary">{String(index + 1).padStart(2, '0')}</strong>{turno.startup} <small>· {turno.estado === 'en_turno' ? 'En turno' : 'En espera'}</small>{turno.id === room.data.miTurno && <small> · Tu solicitud</small>}</span>
      {room.data.moderador && <span className="flex flex-wrap gap-2">{turno.estado === 'pendiente' && <button type="button" className="sb-small-btn" disabled={mutation.isPending || !!room.data.turnoActivo} onClick={() => mutation.mutate({ id: turno.id, decision: 'conceder' })}>{mutation.isPending && mutation.variables?.id === turno.id ? <Loader2 className="animate-spin" /> : <Hand />}Conceder</button>}{turno.estado === 'en_turno' && <button type="button" className="sb-small-btn" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: turno.id, decision: 'finalizar' })}>{mutation.isPending && mutation.variables?.id === turno.id ? <Loader2 className="animate-spin" /> : <CircleCheck />}Finalizar</button>}</span>}
    </li>)}</ol>}
    {room.data.moderador && room.data.turnoActivo && <p className="sb-note">Hay un turno activo: {turnos.find(turno => turno.id === room.data.turnoActivo)?.startup}. Finalízalo para conceder el siguiente.</p>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message || 'No se pudo moderar el turno.'}</p>}
  </div>;
}
