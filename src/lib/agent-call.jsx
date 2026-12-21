import { createContext, useContext, useEffect, useRef } from 'react';
import { useElevenAgent } from '@/hooks/use-eleven-agent';
import { useAudio } from '@/lib/audio-engine';
import { useAuth } from '@/lib/AuthContext';

// One agent call for the whole app: it lives next to the audio engine, so changing page never cuts it.
// Audio focus: the radio pauses while the call is on and resumes when it ends, if it was playing.
const Ctx = createContext(null);

export default function AgentCallProvider({ children }) {
  const call = useElevenAgent();
  const { user } = useAuth();
  const { bloquearPorLlamada, desbloquearPorLlamada } = useAudio();
  const permiso = useRef(null);
  const activa = call.estado === 'conectando' || call.estado === 'en_llamada';

  useEffect(() => {
    if(!activa && permiso.current){
      const anterior=permiso.current;
      permiso.current=null;
      desbloquearPorLlamada(anterior);
    }
  },[call.estado,user?.id]);

  const empezar = consentimiento => {
    if(activa || permiso.current || !user?.id)return;
    permiso.current=bloquearPorLlamada();
    if(permiso.current)call.empezar(consentimiento);
  };

  return <Ctx.Provider value={{ ...call, activa, empezar }}>{children}</Ctx.Provider>;
}

export const useAgentCall = () => useContext(Ctx);
