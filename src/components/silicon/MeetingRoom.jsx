import { useNavigate } from '@tanstack/react-router';
import { AudioLines, MessagesSquare, LockKeyhole } from 'lucide-react';
import MeetingStage from '@/components/silicon/MeetingStage';
import RoomPanel from '@/components/silicon/RoomPanel';
import AgentVoiceCall from '@/components/silicon/agent/AgentVoiceCall';
import { useAgentCall } from '@/lib/agent-call';
import './styles/lya.css';

export default function MeetingRoom({ tab = 'Conversación', club = false, accessLabel, mesa = false }) {
  const llamada = useAgentCall();
  const navegar = useNavigate();
  if (club) return <div className="sb-room-layout">
    <MeetingStage club accessLabel={accessLabel} />
    <div className="sb-room-grid is-club"><RoomPanel tab={tab} club /></div>
  </div>;
  const mostrarMesa = (mesa || tab !== 'Conversación') && !llamada.activa;
  const abrir = privada => navegar({ to: '/agent-connect', search: privada ? {} : { espacio: 'mesa' }, resetScroll: false });
  return <div className="lya-room" data-live={llamada.activa}>
    <header className="lya-bar">
      <h1>Agent Connect</h1>
      <div className="lya-switch" aria-label="Espacios de Agent Connect" role="group">
        <button type="button" aria-pressed={!mostrarMesa} onClick={() => abrir(true)}><AudioLines />Lya</button>
        <button type="button" disabled={llamada.activa} aria-pressed={mostrarMesa} onClick={() => abrir(false)}><MessagesSquare />Mesa</button>
      </div>
      <small><LockKeyhole />{mostrarMesa ? 'Mesa moderada' : 'Conversación privada'}</small>
    </header>
    {mostrarMesa && <RoomPanel tab={tab} />}
    <div className="lya-private" hidden={mostrarMesa}><AgentVoiceCall visible={!mostrarMesa} /></div>
  </div>;
}
