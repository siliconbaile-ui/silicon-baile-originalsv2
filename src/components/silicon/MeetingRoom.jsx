import MeetingStage from '@/components/silicon/MeetingStage';
import RoomPanel from '@/components/silicon/RoomPanel';
import AgentVoiceCall from '@/components/silicon/agent/AgentVoiceCall';

export default function MeetingRoom({ tab = 'Conversación', club = false, accessLabel }) {
  return <div className="sb-room-layout">
    <MeetingStage club={club} accessLabel={accessLabel} />
    <div className={`sb-room-grid ${club ? 'is-club' : ''}`}>
      <RoomPanel tab={tab} club={club} />
      {!club && <AgentVoiceCall />}
    </div>
  </div>;
}
