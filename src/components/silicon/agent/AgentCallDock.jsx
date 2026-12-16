import { Link, useRouterState } from '@tanstack/react-router';
import { Loader2, Mic, MicOff, PhoneOff } from 'lucide-react';
import { useAgentCall } from '@/lib/agent-call';

// Floating control shown on every page except Agent Connect while a call with Lya is on.
export default function AgentCallDock() {
  const call = useAgentCall();
  const path = useRouterState({ select: s => s.location.pathname });
  if (!call.activa || path === '/agent-connect' || call.voz==='duo') return null;
  const ultimo = call.mensajes[call.mensajes.length - 1];
  return <aside className="sb-call-dock sb-surface fixed bottom-24 right-4 z-40 grid w-80 max-w-[calc(100vw-2rem)] gap-2 p-3 shadow-lg" aria-label="Llamada con Lya en curso">
    <div className="flex items-center justify-between gap-2">
      <span className="sb-chip" role="status"><i className={`sb-led ${call.estado === 'en_llamada' ? 'is-on' : ''}`} aria-hidden="true" />{call.estado === 'conectando' ? 'Conectando…' : call.hablando ? 'Lya está hablando' : 'En llamada con Lya'}</span>
      <Link to="/agent-connect" className="text-xs underline">Volver a la sala</Link>
    </div>
    {ultimo && <p className="line-clamp-2 text-xs text-muted-foreground"><strong className={ultimo.quien === 'agente' ? 'text-primary' : 'text-mint'}>{ultimo.quien === 'agente' ? 'Lya' : 'Tú'}:</strong> {ultimo.texto}</p>}
    <div className="flex gap-2">
      {call.escuchaPrivada ? <button type="button" className="sb-btn" onClick={call.volverAVoz}><Mic />Volver a conversar</button> :
        <button type="button" className="sb-btn" onClick={call.alternarMicro} aria-pressed={call.muted} disabled={call.estado !== 'en_llamada'}>{call.muted ? <MicOff /> : <Mic />}{call.muted ? 'Activar' : 'Silenciar'}</button>}
      <button type="button" className="sb-primary" onClick={call.colgar}>{call.estado === 'conectando' ? <Loader2 className="animate-spin" /> : <PhoneOff />}Colgar</button>
    </div>
  </aside>;
}
