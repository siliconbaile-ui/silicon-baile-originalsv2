import { createContext, useContext, useEffect, useRef } from 'react';
import { useElevenAgent } from '@/hooks/use-eleven-agent';
import { useAudio } from '@/lib/audio-engine';

// One agent call for the whole app: it lives next to the audio engine, so changing page never cuts it.
// Audio focus: the radio pauses while the call is on and resumes when it ends, if it was playing.
const Ctx = createContext(null);

export default function AgentCallProvider({ children }) {
  const call = useElevenAgent();
  const { status, toggle } = useAudio();
  const reanudar = useRef(false);
  const activa = call.estado === 'conectando' || call.estado === 'en_llamada';

  useEffect(() => {
    if (!activa && reanudar.current) { reanudar.current = false; if (status !== 'playing') toggle(); }
  }, [activa]);

  const empezar = consentimiento => {
    if (['playing','loading','buffering'].includes(status)) { reanudar.current = true; toggle(); }
    call.empezar(consentimiento);
  };

  return <Ctx.Provider value={{ ...call, activa, empezar }}>{children}</Ctx.Provider>;
}

export const useAgentCall = () => useContext(Ctx);
