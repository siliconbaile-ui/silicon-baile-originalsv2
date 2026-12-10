import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AudioLines, Loader2, LogIn, Mic, MicOff, PhoneCall, PhoneOff } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { useAgentCall } from '@/lib/agent-call';
import { estadoMemoriaParaLlamada } from '@/lib/memoria-lya.functions';
import { estadoAgentConnectParaLlamada } from '@/lib/agent-connect.functions';
import ActaLlamada from '@/components/silicon/agent/ActaLlamada';
import ElevenLabsCredit from '@/components/silicon/elevenlabs/ElevenLabsCredit';
import LyaToolsPreview, { FuentesLya } from '@/components/silicon/agent/LyaToolsPreview';
import { TEXTO_CONSENTIMIENTO_LLAMADA, VERSION_CONSENTIMIENTO_LLAMADA } from '@/lib/agente-consentimiento';

const ESTADO = { idle: 'Listo para llamar', conectando: 'Conectando con Lya…', en_llamada: 'En llamada', terminada: 'Llamada terminada', error: 'Sin conexión' };

export default function AgentVoiceCall() {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const call = useAgentCall();
  const leerMemoria = useServerFn(estadoMemoriaParaLlamada);
  const leerAgentConnect = useServerFn(estadoAgentConnectParaLlamada);
  const log = useRef(null);
  const [aceptado, setAceptado] = useState(false);
  const [usarMemoria, setUsarMemoria] = useState(false);
  const [usarAgentConnect, setUsarAgentConnect] = useState(false);
  const [probarHerramientas, setProbarHerramientas] = useState(false);
  const { activa, empezar } = call;
  const prepararContexto = !!user && aceptado && !activa && !probarHerramientas;
  const memoria = useQuery({ queryKey: ['memoria-lya-call', user?.id], queryFn: () => leerMemoria(), enabled: prepararContexto, staleTime: 0 });
  const agentConnect = useQuery({ queryKey: ['agent-connect-lya', user?.id], queryFn: () => leerAgentConnect(), enabled: prepararContexto, staleTime: 0 });
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [call.mensajes.length]);
  return <section id="llamada-lya" className="sb-surface sb-room-voice" aria-labelledby="orbital-voz">
    <header className="sb-room-voice-header">
      <div className="sb-room-voice-symbol"><AudioLines aria-hidden="true" /></div>
      <div><p className="sb-room-kicker">Llamada privada</p><h2 id="orbital-voz">Habla con Lya</h2></div>
    </header>
    <p className="sb-note">Conversa con la agente de IA de SiliconBaile sobre conexiones, alianzas o campañas. Hasta 60 minutos por llamada.</p>
    <div className="sb-room-voice-status">
      <ElevenLabsCredit compact label="ElevenAgents" />
      <span role="status"><i className={`sb-led ${call.estado === 'en_llamada' ? 'is-on' : ''}`} aria-hidden="true" />{call.estado === 'en_llamada' && call.hablando ? 'Lya está hablando' : ESTADO[call.estado]}</span>
    </div>
    {!activa && <details className="sb-room-voice-notice">
      <summary>Aviso de consentimiento de voz</summary>
      <p id="consentimiento-voz" className="sb-note">{TEXTO_CONSENTIMIENTO_LLAMADA}</p>
    </details>}
    {user && !activa && <label className="sb-room-accept" htmlFor="acepto-consentimiento-voz">
      <input id="acepto-consentimiento-voz" type="checkbox" checked={aceptado} onChange={e => setAceptado(e.target.checked)} aria-describedby="consentimiento-voz" />
      <span>Acepto transmitir mi voz a ElevenLabs para esta llamada privada.</span>
    </label>}
    {prepararContexto && (memoria.isPending || agentConnect.isPending) && <p className="sb-note" role="status">Consultando las opciones de contexto para esta llamada…</p>}
    {prepararContexto && memoria.data?.permitida && memoria.data?.grafoDisponible && memoria.data.cantidad > 0 && <label className="flex items-start gap-2 text-sm" htmlFor="incluir-memoria-voz">
      <input id="incluir-memoria-voz" type="checkbox" checked={usarMemoria} onChange={e => setUsarMemoria(e.target.checked)} />
      <span>Incluir hasta los seis recuerdos personales más recientes ({memoria.data.cantidad} guardados) en esta llamada privada.</span>
    </label>}
    {prepararContexto && (memoria.isError || (memoria.data?.permitida && memoria.data?.grafoDisponible === false)) && <p className="sb-note" role="status">La memoria personal no está disponible para esta llamada.</p>}
    {prepararContexto && agentConnect.data?.elegible && agentConnect.data?.grafoDisponible && agentConnect.data.cantidad > 0 && <label className="flex items-start gap-2 text-sm" htmlFor="incluir-agent-connect-voz">
      <input id="incluir-agent-connect-voz" type="checkbox" checked={usarAgentConnect} onChange={e => setUsarAgentConnect(e.target.checked)} />
      <span>Incluir hasta seis mensajes de Agent Connect consentidos por sus autores ({agentConnect.data.cantidad} disponibles) en esta llamada privada.</span>
    </label>}
    {prepararContexto && (agentConnect.isError || (agentConnect.data?.elegible && agentConnect.data?.grafoDisponible === false)) && <p className="sb-note" role="status">La conversación compartida no está disponible para esta llamada.</p>}
    {user?.role === 'admin' && !activa && <LyaToolsPreview usar={probarHerramientas} onUsar={setProbarHerramientas} />}
    {call.herramienta && <p className="sb-note" role="status">Lya está consultando una herramienta…</p>}
    {call.fuentes.length > 0 && <details className="sb-room-voice-notice">
      <summary>Fuentes de la última búsqueda</summary>
      <FuentesLya fuentes={call.fuentes} />
    </details>}
    {call.mensajes.length > 0 && <div ref={log} role="log" aria-live="polite" aria-label="Transcripción de la llamada" className="grid max-h-64 gap-2 overflow-auto text-sm">
      {call.mensajes.map((m, i) => <p key={i}><strong className={m.quien === 'agente' ? 'text-primary' : 'text-mint'}>{m.quien === 'agente' ? 'Lya' : 'Tú'}:</strong> {m.texto}</p>)}
    </div>}
    {!activa && call.mensajes.length > 0 && <ActaLlamada mensajes={call.mensajes} />}
    {call.error && <p className="text-sm text-destructive" role="alert">{call.error}</p>}
    <div className="sb-room-voice-actions">
      {isLoadingAuth ? null : !user ? <button type="button" className="sb-primary" onClick={() => navigateToLogin()}><LogIn />Inicia sesión para hablar</button>
        : activa ? <>
          <button type="button" className="sb-btn" onClick={call.alternarMicro} aria-pressed={call.muted} disabled={call.estado !== 'en_llamada'}>{call.muted ? <MicOff /> : <Mic />}{call.muted ? 'Activar micrófono' : 'Silenciar'}</button>
          <button type="button" className="sb-primary" onClick={call.colgar}>{call.estado === 'conectando' ? <Loader2 className="animate-spin" /> : <PhoneOff />}Colgar</button>
        </> : <button type="button" className="sb-primary" disabled={!aceptado} onClick={() => {
          empezar({ aceptado: true, version: VERSION_CONSENTIMIENTO_LLAMADA,
            usar_memoria: prepararContexto && usarMemoria && memoria.data?.grafoDisponible === true,
            usar_agent_connect: prepararContexto && usarAgentConnect && agentConnect.data?.grafoDisponible === true,
            probar_herramientas: probarHerramientas });
          setAceptado(false);
          setUsarMemoria(false);
          setUsarAgentConnect(false);
          setProbarHerramientas(false);
        }}><PhoneCall />{probarHerramientas ? 'Llamar a Lya con herramientas' : call.estado === 'terminada' ? 'Llamar de nuevo' : 'Llamar a Lya'}</button>}
    </div>
  </section>;
}
