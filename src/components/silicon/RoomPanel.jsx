import PageTabs from '@/components/silicon/PageTabs';
import SessionAgenda from '@/components/silicon/SessionAgenda';
import { roomTabs } from '@/lib/silicon-data';
import ClubTextConversation from '@/components/silicon/club/ClubTextConversation';
import ClubLiveQueue from '@/components/silicon/club/ClubLiveQueue';
import AgentMemoryPanel from '@/components/silicon/agent/AgentMemoryPanel';
import AgentConnectTextConversation from '@/components/silicon/agent/AgentConnectTextConversation';
import AgentConnectQueue from '@/components/silicon/agent/AgentConnectQueue';
export default function RoomPanel({ tab, club }) {
  const tabs = club ? roomTabs.map(([title, path], i) => [title, i ? path : '/the-club']) : roomTabs;
  return <section className="sb-room-panel sb-surface" aria-label="Mesa de conversación"><PageTabs items={tabs} active={tab} label="Secciones de la mesa" className="sb-room-tabs" />
    {tab === 'Conversación' ? (club ? <ClubTextConversation /> : <AgentConnectTextConversation />) : <div className="sb-room-pane"><h2>{tab}</h2>
      {tab === 'Permisos' && <><p className="sb-note">{club ? 'Acceso privado por aprobación de administración. La aprobación no verifica identidad legal.' : 'Participan titulares con ficha publicada y vigente del Startup Passport. La aprobación editorial no verifica identidad legal.'}</p><ul className="sb-list">{(club ? ['Mensajes de texto compartidos solo con acceso aprobado y consentimiento por mensaje.', 'Consentimiento para captar voz: no solicitado; no hay canal de voz.', 'Micrófono y grabación de audio: desactivados.', 'Emisión a Orbital Radio: desactivada.'] : ['Turnos de texto concedidos por moderación; no habilitan micrófono ni emisión.', 'Cada aporte se comparte y guarda en la aplicación y Neo4j con consentimiento explícito.', 'Lya solo recibe los aportes consentidos cuando quien inicia una llamada activa el contexto para esa llamada.', 'La llamada de voz con Lya sigue siendo privada y usa su consentimiento propio.']).map(v => <li key={v}>{v}</li>)}</ul>{!club && <AgentMemoryPanel />}</>}
      {tab === 'Cola de invitados' && (club ? <ClubLiveQueue /> : <AgentConnectQueue />)}
      {tab === 'Sesiones próximas' && <><p className="sb-note">Agenda de ejemplo · sin reservas abiertas.</p><SessionAgenda /></>}
    </div>}
  </section>;
}
