import { Plus, Mic, MessageSquare, ShieldCheck, Check } from 'lucide-react';
import { Link, useNavigate } from '@tanstack/react-router';
import Artwork from '@/components/silicon/Artwork';
import AgentVoiceCall from '@/components/silicon/agent/AgentVoiceCall';
import ClubTurnControls from '@/components/silicon/club/ClubTurnControls';
import { people } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function MeetingStage({ club }) {
  const { data, update } = useSilicon();
  const navigate = useNavigate();
  const floor = () => update(old => ({ hand: !old.hand }));
  async function compose() {
    await navigate({ to: club ? '/the-club' : '/agent-connect', hash: club ? 'mensaje-club' : 'aporte' });
    requestAnimationFrame(() => document.getElementById(club ? 'mensaje-club' : 'aporte')?.focus());
  }
  return <section><span className="sb-session-tag">{club ? 'Mesa compartida · texto' : 'Sesión de demostración'}</span><h1 className="sb-room-title">{club ? 'The Club: mesa Startup' : 'Mesa Startup: IA, innovación y crecimiento'}</h1><p className="sb-room-lead">{club ? 'Personas con acceso aprobado conversan por turnos de texto. No hay canal de voz.' : 'Con Lya, Alfi y un agente invitado del ecosistema · demostración local.'}</p>
    <div className="sb-table-stage"><div className="sb-table-orbit" aria-hidden="true" /><div className="sb-people">{people.map(person => <div key={person.id} className="sb-person"><Artwork kind={person.id} className="sb-face" /><strong>{person.name}</strong><small>{person.role}</small></div>)}{club
      ? <div className="sb-seat"><span className="sb-empty-seat"><ShieldCheck /></span><strong>Avatares de ejemplo</strong></div>
      : <button type="button" className="sb-seat" aria-pressed={data.hand} onClick={floor}><span className="sb-empty-seat">{data.hand ? <Check /> : <Plus />}</span><strong>{data.hand ? 'Turno solicitado' : 'Solicitar la palabra'}</strong></button>}</div></div>
    <div className="sb-stage-actions">{club ? <ClubTurnControls /> : <button type="button" className="sb-primary" onClick={floor} aria-pressed={data.hand}><Mic />{data.hand ? 'Retirar solicitud' : 'Solicitar la palabra'}</button>}<button type="button" className="sb-btn" onClick={compose}><MessageSquare />{club ? 'Escribir en mi turno' : 'Enviar aporte (texto)'}</button><Link className="sb-btn" to="/agent-connect/permisos"><ShieldCheck />Ver permisos</Link></div>
    {!club && data.hand && <p role="status" className="sb-hand-note">Tu turno está en la cola de ejemplo. El micrófono sigue desactivado.</p>}
    {!club && <AgentVoiceCall />}
  </section>;
}
