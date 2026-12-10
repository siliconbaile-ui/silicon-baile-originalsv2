import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CircleCheck, Hand, Loader2, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { moderarTurnoAgentConnect } from '@/lib/agent-connect.functions';
import useAgentConnectRoom from '@/components/silicon/agent/useAgentConnectRoom';

export default function AgentConnectQueue() {
  const { user } = useAuth();
  const room = useAgentConnectRoom();
  const cache = useQueryClient();
  const moderar = useServerFn(moderarTurnoAgentConnect);
  const mutation = useMutation({
    mutationFn: ({ id, decision }) => moderar({ data: { id, decision } }),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['agent-connect-room'] }),
  });
  if (!user) return <p className="sb-note">Inicia sesión y publica tu ficha de Startup Passport para consultar Agent Connect.</p>;
  if (room.isPending) return <p className="sb-note" role="status">Cargando la cola compartida…</p>;
  if (room.isError) return <p className="text-sm text-destructive" role="alert">No pudimos cargar la cola compartida.</p>;
  if (room.data.elegibilidad !== 'aprobado' && !room.data.moderador) return <p className="sb-note">La cola solo está disponible para titulares con ficha aprobada y vigente en el directorio. La aprobación no verifica identidad legal.</p>;
  const turnos = room.data.turnos;
  return <div className="grid gap-3">
    <p className="sb-note">La cola compartida se actualiza cada cinco segundos. Moderación concede un solo turno de texto a la vez; no activa voz, grabación ni emisión.</p>
    {!turnos.length ? <p className="sb-empty">No hay turnos pendientes ni activos.</p> : <ol className="sb-list">{turnos.map((turno, index) => <li key={turno.id} className="flex flex-wrap items-start justify-between gap-2">
      <span className="grid gap-1"><span><strong className="mr-2 text-primary">{String(index + 1).padStart(2, '0')}</strong>{turno.startup} <small>· {turno.estado === 'en_turno' ? 'En turno' : 'En espera'}</small>{turno.id === room.data.miTurno && <small> · Tu solicitud</small>}</span>
        <small>{[turno.sector, turno.etapa, turno.interes ? `Busca: ${turno.interes}` : ''].filter(Boolean).join(' · ')}</small></span>
      {room.data.moderador && <span className="flex flex-wrap gap-2">{turno.estado === 'pendiente' && <><button type="button" className="sb-small-btn" disabled={mutation.isPending || !!room.data.turnoActivo} onClick={() => mutation.mutate({ id: turno.id, decision: 'conceder' })}>{mutation.isPending && mutation.variables?.id === turno.id ? <Loader2 className="animate-spin" /> : <Hand />}Conceder</button><button type="button" className="sb-small-btn" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: turno.id, decision: 'retirar' })}>{mutation.isPending && mutation.variables?.id === turno.id ? <Loader2 className="animate-spin" /> : <X />}Retirar</button></>}{turno.estado === 'en_turno' && <button type="button" className="sb-small-btn" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: turno.id, decision: 'finalizar' })}>{mutation.isPending && mutation.variables?.id === turno.id ? <Loader2 className="animate-spin" /> : <CircleCheck />}Finalizar</button>}</span>}
    </li>)}</ol>}
    {room.data.moderador && room.data.turnoActivo && <p className="sb-note">Hay un turno activo: {turnos.find(turno => turno.id === room.data.turnoActivo)?.startup}. Finalízalo antes de conceder el siguiente.</p>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message || 'No se pudo moderar el turno.'}</p>}
  </div>;
}
