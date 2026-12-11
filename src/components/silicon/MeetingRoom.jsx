import MeetingStage from '@/components/silicon/MeetingStage';
import RoomPanel from '@/components/silicon/RoomPanel';
import AgentVoiceCall from '@/components/silicon/agent/AgentVoiceCall';
import { useAgentCall } from '@/lib/agent-call';

export default function MeetingRoom({ tab = 'Conversación', club = false, accessLabel }) {
  const llamada = useAgentCall();
  return <div className="sb-room-layout" data-llamada={!club && llamada.activa}>
    <MeetingStage club={club} accessLabel={accessLabel} />
    <div className={`sb-room-grid ${club ? 'is-club' : ''}`}>
      <RoomPanel tab={tab} club={club} />
      {!club && <AgentVoiceCall />}
    </div>
  </div>;
}
