import MeetingStage from '@/components/silicon/MeetingStage';
import RoomPanel from '@/components/silicon/RoomPanel';
import RoomSidebar from '@/components/silicon/RoomSidebar';
export default function MeetingRoom({ tab = 'Conversación', club = false }) {
  return <div className="sb-room-grid"><MeetingStage club={club} /><RoomPanel tab={tab} club={club} /><RoomSidebar club={club} /></div>;
}
