import PageTabs from '@/components/silicon/PageTabs';
import TextConversation from '@/components/silicon/TextConversation';
import SessionAgenda from '@/components/silicon/SessionAgenda';
import { roomTabs } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
import ClubTextConversation from '@/components/silicon/club/ClubTextConversation';
import ClubLiveQueue from '@/components/silicon/club/ClubLiveQueue';
import AgentMemoryPanel from '@/components/silicon/agent/AgentMemoryPanel';
export default function RoomPanel({ tab, club }) {
  const { data, update } = useSilicon();
  const tabs = club ? roomTabs.map(([title, path], i) => [title, i ? path : '/the-club']) : roomTabs;
  return <section className="sb-room-panel sb-surface" aria-label="Mesa de conversación"><PageTabs items={tabs} active={tab} label="Secciones de la mesa" className="sb-room-tabs" />
    {tab === 'Conversación' ? (club ? <ClubTextConversation /> : <TextConversation />) : <div className="sb-room-pane"><h2>{tab}</h2>
      {tab === 'Permisos' && <><p className="sb-note">{club ? 'Acceso privado por aprobación de administración. La aprobación no verifica identidad legal.' : 'Sesión de demostración en modo texto.'}</p><ul className="sb-list">{(club ? ['Mensajes de texto compartidos solo con acceso aprobado y consentimiento por mensaje.', 'Consentimiento para captar voz: no solicitado; no hay canal de voz.', 'Micrófono y grabación de audio: desactivados.', 'Emisión a Orbital Radio: desactivada.'] : ['Identidad externa: sin verificar.', 'Consentimiento para captar voz: no otorgado.', 'Micrófono y grabación: desactivados.', 'Herramientas externas y emisión: desactivadas.']).map(v => <li key={v}>{v}</li>)}</ul>{!club && <AgentMemoryPanel />}</>}
      {tab === 'Cola de invitados' && (club ? <ClubLiveQueue /> : <><p className="sb-note">Orden de ejemplo, sin invitaciones reales.</p><ol className="sb-list">{['AndesAI · En revisión', 'BioCircular · Por validar', 'LatamPay · Por validar', ...(data.hand ? ['Tu turno · Solicitado en esta pestaña'] : [])].map((v, i) => <li key={v}><strong className="text-primary mr-2">0{i + 1}</strong>{v}</li>)}</ol><button type="button" className="sb-small-btn" onClick={() => update({ hand: !data.hand })}>{data.hand ? 'Retirar mi turno' : 'Solicitar la palabra'}</button></>)}
      {tab === 'Sesiones próximas' && <><p className="sb-note">Agenda de ejemplo · sin reservas abiertas.</p><SessionAgenda /></>}
    </div>}
  </section>;
}
