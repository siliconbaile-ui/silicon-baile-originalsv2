import { CalendarDays, ListOrdered, MessageSquare, ShieldCheck } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import SessionAgenda from '@/components/silicon/SessionAgenda';
import ClubTextConversation from '@/components/silicon/club/ClubTextConversation';
import ClubLiveQueue from '@/components/silicon/club/ClubLiveQueue';
import ClubTurnControls from '@/components/silicon/club/ClubTurnControls';
import AgentMemoryPanel from '@/components/silicon/agent/AgentMemoryPanel';
import AgentConnectTextConversation from '@/components/silicon/agent/AgentConnectTextConversation';
import AgentConnectQueue from '@/components/silicon/agent/AgentConnectQueue';
import AgentConnectTurnControls from '@/components/silicon/agent/AgentConnectTurnControls';

const sections = [
  { tab: 'Conversación', label: 'Conversación', icon: MessageSquare, to: '/agent-connect' },
  { tab: 'Cola de invitados', label: 'Cola de turnos', icon: ListOrdered, to: '/agent-connect/cola', seccion: 'cola' },
  { tab: 'Permisos', label: 'Permisos', icon: ShieldCheck, to: '/agent-connect/permisos', seccion: 'permisos' },
  { tab: 'Sesiones próximas', label: 'Agenda', icon: CalendarDays, to: '/agent-connect/sesiones' },
];

export default function RoomPanel({ tab, club }) {
  const conversation = tab === 'Conversación';
  const queue = tab === 'Cola de invitados';
  const title = conversation ? 'Conversación de la mesa' : queue ? 'Cola de turnos' : tab === 'Sesiones próximas' ? 'Agenda de ejemplo' : 'Acceso y permisos';

  return <section className="sb-room-panel sb-surface" aria-labelledby="room-panel-title">
    <nav className="sb-room-tabs" aria-label="Secciones de la mesa">
      {sections.filter(section => !club || section.tab !== 'Sesiones próximas').map(({ tab: id, label, icon: Icon, to, seccion }) => (
        <Link key={id} to={club ? '/the-club' : to} search={club ? (seccion ? { seccion } : {}) : id === 'Conversación' ? { espacio: 'mesa' } : {}}
          activeOptions={{ exact: true }} activeProps={{ 'aria-current': tab === id ? 'page' : undefined }}
          inactiveProps={{ 'aria-current': tab === id ? 'page' : undefined }}>
          <Icon aria-hidden="true" />{label}
        </Link>
      ))}
    </nav>
    <div className="sb-room-pane">
      <header className="sb-room-panel-heading">
        <div>
          <h2 id="room-panel-title">{title}</h2>
          {conversation && <p className="sb-note">Los mensajes se comparten con los miembros de esta mesa.</p>}
          {queue && <p className="sb-note">Moderación concede un turno de texto a la vez.</p>}
        </div>
        {(conversation || queue) && <div className="sb-room-turn">
          {club ? <ClubTurnControls /> : <AgentConnectTurnControls />}
        </div>}
      </header>
      {conversation && (club ? <ClubTextConversation /> : <AgentConnectTextConversation />)}
      {queue && (club ? <ClubLiveQueue /> : <AgentConnectQueue />)}
      {tab === 'Permisos' && <>
        <ul className="sb-list">
          {(club ? [
            'La administración revisa el acceso a The Club. La aprobación no verifica identidad legal.',
            'Cada mensaje requiere el consentimiento de su autor.',
            'La mesa funciona por texto. El micrófono, la grabación y la emisión de audio están desactivados.',
          ] : [
            'Las fichas publicadas y vigentes del Startup Passport dan acceso a la mesa. La aprobación editorial no verifica identidad legal.',
            'Cada aporte requiere consentimiento para compartirse y guardarse en la aplicación y en Neo4j.',
            'Lya recibe los aportes consentidos cuando quien la llama activa esa opción para esa llamada privada.',
          ]).map(item => <li key={item}>{item}</li>)}
        </ul>
        {!club && <AgentMemoryPanel />}
      </>}
      {tab === 'Sesiones próximas' && <><p className="sb-note">Sesiones ilustrativas. No hay reservas abiertas.</p><SessionAgenda /></>}
    </div>
  </section>;
}
