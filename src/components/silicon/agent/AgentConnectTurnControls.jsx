import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Hand, Loader2, X } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { retirarTurnoAgentConnect, solicitarTurnoAgentConnect } from '@/lib/agent-connect.functions';
import useAgentConnectRoom from '@/components/silicon/agent/useAgentConnectRoom';

export default function AgentConnectTurnControls() {
  const { user } = useAuth();
  const room = useAgentConnectRoom();
  const cache = useQueryClient();
  const solicitar = useServerFn(solicitarTurnoAgentConnect);
  const retirar = useServerFn(retirarTurnoAgentConnect);
  const mutation = useMutation({
    mutationFn: ({ id }) => id ? retirar({ data: { id } }) : solicitar(),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['agent-connect-room'] }),
  });
  if (!user) return <p className="sb-note">Inicia sesión y publica tu ficha de Startup Passport para solicitar un turno moderado.</p>;
  if (room.isPending) return <p className="sb-note" role="status">Consultando tu acceso a Agent Connect…</p>;
  if (room.isError) return <p className="text-sm text-destructive" role="alert">No pudimos consultar la cola de Agent Connect.</p>;
  if (room.data.moderador) return <p className="sb-note">Tu cuenta administra la cola; los turnos se gestionan en “Cola de invitados”.</p>;
  if (room.data.elegibilidad !== 'aprobado') return <p className="sb-note">Para participar, tu Startup Passport debe tener una ficha aprobada y vigente en el directorio. La aprobación no verifica identidad legal.</p>;
  const turno = room.data.turnos.find(item => item.id === room.data.miTurno);
  return <div className="grid gap-2">
    {!turno && <button type="button" className="sb-primary" disabled={mutation.isPending} onClick={() => mutation.mutate({})}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <Hand />}Solicitar turno de texto</button>}
    {turno?.estado === 'pendiente' && <div className="flex flex-wrap items-center gap-2"><p className="sb-note" role="status">Solicitud recibida · esperando a moderación.</p><button type="button" className="sb-small-btn" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: turno.id })}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <X />}Retirar solicitud</button></div>}
    {turno?.estado === 'en_turno' && <p className="sb-chip justify-self-start" role="status"><Hand className="h-4 w-4" />Tu turno de texto está activo.</p>}
    {room.data.turnoActivo && turno?.estado !== 'en_turno' && <p className="sb-note">Hay otra participación en curso; moderación te avisará cuando avance la cola.</p>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message || 'No se pudo actualizar tu turno.'}</p>}
  </div>;
}
