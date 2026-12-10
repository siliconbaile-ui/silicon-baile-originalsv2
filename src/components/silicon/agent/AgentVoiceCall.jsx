import { useEffect, useRef, useState } from 'react';
import { Loader2, LogIn, Mic, MicOff, PhoneCall, PhoneOff } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { useAgentCall } from '@/lib/agent-call';
import ActaLlamada from '@/components/silicon/agent/ActaLlamada';
import ElevenLabsCredit from '@/components/silicon/elevenlabs/ElevenLabsCredit';
import { TEXTO_CONSENTIMIENTO_LLAMADA, VERSION_CONSENTIMIENTO_LLAMADA } from '@/lib/agente-consentimiento';

const ESTADO = { idle: 'Listo para llamar', conectando: 'Conectando con Lya…', en_llamada: 'En llamada', terminada: 'Llamada terminada', error: 'Sin conexión' };

export default function AgentVoiceCall() {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const call = useAgentCall();
  const log = useRef(null);
  const [aceptado, setAceptado] = useState(false);
  const { activa, empezar } = call;
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [call.mensajes.length]);
  return <section className="sb-surface grid gap-3 p-4" aria-labelledby="orbital-voz">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="orbital-voz" className="sb-h3">Habla con Lya</h2>
      <div className="flex flex-wrap items-center gap-2"><ElevenLabsCredit compact label="ElevenAgents" />
        <span className="sb-chip" role="status"><i className={`sb-led ${call.estado === 'en_llamada' ? 'is-on' : ''}`} aria-hidden="true" />{call.estado === 'en_llamada' && call.hablando ? 'Lya está hablando' : ESTADO[call.estado]}</span></div>
    </div>
    <p className="sb-note">Lya, agente ejecutiva de voz con ElevenLabs. Explica la plataforma y la radio, propone campañas y borradores de acuerdos. Es una IA; cada llamada dura hasta 60 minutos y sigue activa aunque cambies de página. Al colgar puedes descargar la transcripción; generar y guardar el acta requiere tu consentimiento aparte.</p>
    <p className="sb-note" id="consentimiento-voz">{TEXTO_CONSENTIMIENTO_LLAMADA}</p>
    {user && !activa && <label className="flex items-start gap-2 text-sm" htmlFor="acepto-consentimiento-voz">
      <input id="acepto-consentimiento-voz" type="checkbox" checked={aceptado} onChange={e => setAceptado(e.target.checked)} aria-describedby="consentimiento-voz" />
      <span>Acepto este uso privado de voz para iniciar la llamada.</span>
    </label>}
    {call.mensajes.length > 0 && <div ref={log} role="log" aria-live="polite" aria-label="Transcripción de la llamada" className="grid max-h-64 gap-2 overflow-auto text-sm">
      {call.mensajes.map((m, i) => <p key={i}><strong className={m.quien === 'agente' ? 'text-primary' : 'text-mint'}>{m.quien === 'agente' ? 'Lya' : 'Tú'}:</strong> {m.texto}</p>)}
    </div>}
    {!activa && call.mensajes.length > 0 && <ActaLlamada mensajes={call.mensajes} />}
    {call.error && <p className="text-sm text-destructive" role="alert">{call.error}</p>}
    <div className="flex flex-wrap gap-2">
      {isLoadingAuth ? null : !user ? <button type="button" className="sb-primary" onClick={() => navigateToLogin()}><LogIn />Inicia sesión para hablar</button>
        : activa ? <>
          <button type="button" className="sb-btn" onClick={call.alternarMicro} aria-pressed={call.muted} disabled={call.estado !== 'en_llamada'}>{call.muted ? <MicOff /> : <Mic />}{call.muted ? 'Activar micrófono' : 'Silenciar'}</button>
          <button type="button" className="sb-primary" onClick={call.colgar}>{call.estado === 'conectando' ? <Loader2 className="animate-spin" /> : <PhoneOff />}Colgar</button>
        </> : <button type="button" className="sb-primary" disabled={!aceptado} onClick={() => { setAceptado(false); empezar({ aceptado: true, version: VERSION_CONSENTIMIENTO_LLAMADA }); }}><PhoneCall />{call.estado === 'terminada' ? 'Llamar de nuevo' : 'Llamar a Lya'}</button>}
    </div>
  </section>;
}

