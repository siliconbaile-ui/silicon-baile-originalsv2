import { useEffect, useRef } from 'react';
import { Loader2, LogIn, Mic, MicOff, PhoneCall, PhoneOff } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { useAudio } from '@/lib/audio-engine';
import { useElevenAgent } from '@/hooks/use-eleven-agent';

const ESTADO = { idle: 'Listo para llamar', conectando: 'Conectando con Orbital…', en_llamada: 'En llamada', terminada: 'Llamada terminada', error: 'Sin conexión' };

export default function AgentVoiceCall() {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const { status, toggle } = useAudio();
  const call = useElevenAgent();
  const log = useRef(null);
  const activa = call.estado === 'conectando' || call.estado === 'en_llamada';
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [call.mensajes.length]);
  const empezar = () => { if (status === 'playing') toggle(); call.empezar(); };
  return <section className="sb-surface grid gap-3 p-4" aria-labelledby="orbital-voz">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="orbital-voz" className="sb-h3">Habla con Orbital</h2>
      <span className="sb-chip" role="status"><i className={`sb-led ${call.estado === 'en_llamada' ? 'is-on' : ''}`} aria-hidden="true" />{call.estado === 'en_llamada' && call.hablando ? 'Orbital está hablando' : ESTADO[call.estado]}</span>
    </div>
    <p className="sb-note">Agente de voz de ElevenLabs. Conoce la parrilla de Orbital Radio y el directorio aprobado. Es una IA; cada llamada dura hasta 10 minutos.</p>
    {call.mensajes.length > 0 && <div ref={log} role="log" aria-live="polite" aria-label="Transcripción de la llamada" className="grid max-h-64 gap-2 overflow-auto text-sm">
      {call.mensajes.map((m, i) => <p key={i}><strong className={m.quien === 'agente' ? 'text-primary' : 'text-mint'}>{m.quien === 'agente' ? 'Orbital' : 'Tú'}:</strong> {m.texto}</p>)}
    </div>}
    {call.error && <p className="text-sm text-destructive" role="alert">{call.error}</p>}
    <div className="flex flex-wrap gap-2">
      {isLoadingAuth ? null : !user ? <button type="button" className="sb-primary" onClick={() => navigateToLogin()}><LogIn />Inicia sesión para hablar</button>
        : activa ? <>
          <button type="button" className="sb-btn" onClick={call.alternarMicro} aria-pressed={call.muted} disabled={call.estado !== 'en_llamada'}>{call.muted ? <MicOff /> : <Mic />}{call.muted ? 'Activar micrófono' : 'Silenciar'}</button>
          <button type="button" className="sb-primary" onClick={call.colgar}>{call.estado === 'conectando' ? <Loader2 className="animate-spin" /> : <PhoneOff />}Colgar</button>
        </> : <button type="button" className="sb-primary" onClick={empezar}><PhoneCall />{call.estado === 'terminada' ? 'Llamar de nuevo' : 'Llamar a Orbital'}</button>}
    </div>
  </section>;
}