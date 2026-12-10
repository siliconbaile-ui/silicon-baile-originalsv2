import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, Send } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { publicarMensajeClub, TEXTO_CONSENTIMIENTO_MENSAJE_CLUB, VERSION_CONSENTIMIENTO_MENSAJE_CLUB } from '@/lib/club.functions';
import useClubRoom from '@/components/silicon/club/useClubRoom';

const hora = value => new Date(value).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' });

export default function ClubTextConversation() {
  const { user } = useAuth();
  const room = useClubRoom();
  const cache = useQueryClient();
  const publicar = useServerFn(publicarMensajeClub);
  const [texto, setTexto] = useState('');
  const [aceptado, setAceptado] = useState(false);
  const lista = useRef(null);
  const mutation = useMutation({
    mutationFn: () => publicar({ data: {
      turno_id: room.data.miTurno,
      texto,
      aceptado: true,
      version: VERSION_CONSENTIMIENTO_MENSAJE_CLUB,
    } }),
    onSuccess: () => {
      setTexto('');
      setAceptado(false);
      cache.invalidateQueries({ queryKey: ['club-room'] });
    },
  });
  useEffect(() => { if (lista.current) lista.current.scrollTop = lista.current.scrollHeight; }, [room.data?.mensajes?.length]);

  if (room.isPending) return <p className="sb-note" role="status">Conectando con la mesa compartida…</p>;
  if (room.isError) return <p className="text-sm text-destructive" role="alert">No pudimos conectar con la mesa. Recarga la sección para volver a intentarlo.</p>;
  const turno = room.data.turnos.find(item => item.id === room.data.miTurno && item.estado === 'en_turno');

  return <div className="grid gap-3">
    <div ref={lista} role="log" aria-label="Mensajes de texto compartidos de The Club" aria-live="polite" className="sb-chat-list max-h-[28rem]">
      {room.data.mensajes.length ? room.data.mensajes.map(mensaje => <article key={mensaje.id} className="sb-msg">
        <div className="sb-msg-body"><div className="sb-msg-head"><strong>{mensaje.user_id === user?.id ? 'Tú' : mensaje.startup}</strong><small>· Turno de texto</small><time>{hora(mensaje.momento)}</time></div><p>{mensaje.texto}</p></div>
      </article>) : <p className="sb-note p-4">La mesa aún no tiene mensajes. Pide un turno y espera a que moderación lo conceda.</p>}
    </div>
    {room.data.moderador
      ? <p className="sb-note">Moderación: concede un turno desde “Cola de invitados”. Los mensajes se comparten y guardan en la mesa; no se graba ni transmite audio.</p>
      : turno
        ? <form className="grid gap-2" onSubmit={e => { e.preventDefault(); if (texto.trim() && aceptado && !mutation.isPending) mutation.mutate(); }}>
          <label className="sb-field" htmlFor="mensaje-club">Tu mensaje de texto · máximo 500 caracteres<input id="mensaje-club" className="sb-input" autoComplete="off" maxLength={500} value={texto} onChange={e => setTexto(e.target.value)} disabled={mutation.isPending} /></label>
          <label className="flex items-start gap-2 text-xs leading-relaxed" htmlFor="consentimiento-mensaje-club"><input id="consentimiento-mensaje-club" type="checkbox" checked={aceptado} onChange={e => setAceptado(e.target.checked)} aria-describedby="texto-consentimiento-mensaje-club" /><span id="texto-consentimiento-mensaje-club">{TEXTO_CONSENTIMIENTO_MENSAJE_CLUB}</span></label>
          <button type="submit" className="sb-primary justify-self-start" disabled={!texto.trim() || !aceptado || mutation.isPending}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <Send />}Compartir mensaje</button>
        </form>
        : <p className="sb-note">Solo la persona con el turno activo puede enviar texto. Solicita tu turno y espera a moderación.</p>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message || 'No se pudo compartir el mensaje.'}</p>}
  </div>;
}
