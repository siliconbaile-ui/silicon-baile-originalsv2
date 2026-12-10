import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, LogIn, MessageSquare, Send, Trash2 } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useAuth } from '@/lib/AuthContext';
import {
  publicarMensajeAgentConnect, retirarMensajeAgentConnect, reintentarBorradoMensajeAgentConnect,
} from '@/lib/agent-connect.functions';
import {
  TEXTO_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT, VERSION_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT,
} from '@/lib/agent-connect-consentimiento';
import useAgentConnectRoom from '@/components/silicon/agent/useAgentConnectRoom';

const hora = value => new Date(value).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' });

export default function AgentConnectTextConversation() {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const room = useAgentConnectRoom();
  const cache = useQueryClient();
  const publicar = useServerFn(publicarMensajeAgentConnect);
  const retirar = useServerFn(retirarMensajeAgentConnect);
  const reintentar = useServerFn(reintentarBorradoMensajeAgentConnect);
  const [texto, setTexto] = useState('');
  const [aceptado, setAceptado] = useState(false);
  const lista = useRef(null);
  const enviar = useMutation({
    mutationFn: () => publicar({ data: {
      turno_id: room.data.miTurno, texto, aceptado: true,
      version: VERSION_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT,
    } }),
    onSuccess: async () => {
      setTexto('');
      setAceptado(false);
    },
    onSettled: async () => {
      await cache.invalidateQueries({ queryKey: ['agent-connect-room'] });
      await cache.invalidateQueries({ queryKey: ['agent-connect-lya'] });
    },
  });
  const borrar = useMutation({
    mutationFn: ({ id, retry }) => retry ? reintentar({ data: { id } }) : retirar({ data: { id } }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ['agent-connect-room'] });
      await cache.invalidateQueries({ queryKey: ['agent-connect-lya'] });
    },
  });
  const confirmarRetiro = id => {
    if (window.confirm('¿Borrar este aporte de Agent Connect y solicitar su eliminación de Neo4j?')) borrar.mutate({ id, retry: false });
  };
  const errorRetiro = borrar.error && <p className="text-sm text-destructive" role="alert">{borrar.error.message || 'No se pudo borrar el aporte.'}</p>;
  useEffect(() => { if (lista.current) lista.current.scrollTop = lista.current.scrollHeight; }, [room.data?.mensajes?.length]);

  if (isLoadingAuth) return <p className="sb-note" role="status">Consultando tu sesión…</p>;
  if (!user) return <div className="sb-room-empty sb-room-gate">
    <MessageSquare aria-hidden="true" />
    <strong>Empieza con tu Startup Passport</strong>
    <p className="sb-note">Inicia sesión y usa tu ficha publicada para participar.</p>
    <button type="button" className="sb-btn" onClick={() => navigateToLogin()}><LogIn aria-hidden="true" />Iniciar sesión</button>
  </div>;
  if (room.isPending) return <p className="sb-note" role="status">Conectando con la cola de Agent Connect…</p>;
  if (room.isError) return <p className="text-sm text-destructive" role="alert">No pudimos cargar la conversación compartida.</p>;
  const pendientesBorrado = room.data.borradoPendiente > 0 && <div className="grid gap-2"><p className="sb-note" role="status">Neo4j no confirmó todavía el borrado de {room.data.borradoPendiente} aporte(s). Ya no se muestran en la cola ni se incluyen en el contexto de Lya.</p>{room.data.pendientesBorrado.map(id => <button key={id} type="button" className="sb-small-btn justify-self-start" disabled={borrar.isPending} onClick={() => borrar.mutate({ id, retry: true })}>Reintentar borrado de {id.slice(0, 8)}</button>)}</div>;
  if (room.data.elegibilidad !== 'aprobado' && !room.data.moderador) return <div className="grid gap-2">
    {pendientesBorrado}
    {room.data.aportesRevocables?.length > 0 && <details className="sb-room-voice-notice">
      <summary>Gestionar mis aportes anteriores</summary>
      <ul className="sb-list mt-2">{room.data.aportesRevocables.map(aporte => <li key={aporte.id}>
        <p>{aporte.texto}</p>
        <button type="button" className="sb-small-btn mt-2" disabled={borrar.isPending} onClick={() => confirmarRetiro(aporte.id)}><Trash2 />Borrar mi aporte</button>
      </li>)}</ul>
    </details>}
    {errorRetiro}
    <div className="sb-room-empty sb-room-gate">
      <MessageSquare aria-hidden="true" />
      <strong>Revisa tu Startup Passport</strong>
      <p className="sb-note">La conversación está disponible cuando tu ficha está publicada y vigente en el directorio.</p>
      <Link to="/mi-startup-passport" className="sb-btn">Abrir mi Startup Passport</Link>
    </div>
  </div>;
  const turno = room.data.turnos.find(item => item.id === room.data.miTurno && item.estado === 'en_turno');
  return <div className="grid gap-3">
    <div ref={lista} role="log" aria-label="Mensajes compartidos de Agent Connect" aria-live="polite" className="sb-chat-list max-h-[28rem]">
      {room.data.mensajes.length ? room.data.mensajes.map(mensaje => <article key={mensaje.id} className="sb-msg">
        <div className="sb-msg-body"><div className="sb-msg-head"><strong>{mensaje.propio ? 'Tú' : mensaje.startup}</strong><small>· {mensaje.sector || 'Startup Passport'}</small><time>{hora(mensaje.momento)}</time></div><p>{mensaje.texto}</p>
          {mensaje.propio && <button type="button" className="sb-small-btn mt-2" disabled={borrar.isPending} onClick={() => confirmarRetiro(mensaje.id)}>{borrar.isPending && borrar.variables?.id === mensaje.id ? <Loader2 className="animate-spin" /> : <Trash2 />}Borrar mi aporte</button>}
        </div>
      </article>) : <div className="sb-room-empty"><MessageSquare aria-hidden="true" /><strong>La conversación está vacía</strong><p className="sb-note">{room.data.moderador ? 'Aquí aparecerán los aportes de los participantes.' : 'Pide un turno para compartir el primer aporte.'}</p></div>}
    </div>
    {pendientesBorrado}
    {!room.data.moderador && turno
        ? <form id="mensaje-agent-connect" className="grid gap-2" onSubmit={e => { e.preventDefault(); if (texto.trim() && aceptado && !enviar.isPending) enviar.mutate(); }}>
          <label className="sb-field" htmlFor="aporte-agent-connect">Tu aporte de texto · máximo 500 caracteres<textarea id="aporte-agent-connect" className="sb-input min-h-20" autoComplete="off" maxLength={500} value={texto} onChange={e => setTexto(e.target.value)} disabled={enviar.isPending} /></label>
          <label className="flex items-start gap-2 text-xs leading-relaxed" htmlFor="consentimiento-agent-connect"><input id="consentimiento-agent-connect" type="checkbox" checked={aceptado} onChange={e => setAceptado(e.target.checked)} /><span>{TEXTO_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT}</span></label>
          <button type="submit" className="sb-primary justify-self-start" disabled={!texto.trim() || !aceptado || enviar.isPending}>{enviar.isPending ? <Loader2 className="animate-spin" /> : <Send />}Compartir aporte</button>
        </form>
        : null}
    {enviar.error && <p className="text-sm text-destructive" role="alert">{enviar.error.message || 'No se pudo compartir el aporte.'}</p>}
    {errorRetiro}
  </div>;
}
