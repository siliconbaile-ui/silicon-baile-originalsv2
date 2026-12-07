import { Plus, Mic, MessageSquare, ShieldCheck, Check } from 'lucide-react';
import { Link, useNavigate } from '@tanstack/react-router';
import Artwork from '@/components/silicon/Artwork';
import AgentVoiceCall from '@/components/silicon/agent/AgentVoiceCall';
import { people } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function MeetingStage({ club }) {
  const { data, update } = useSilicon();
  const navigate = useNavigate();
  const floor = () => update(old => ({ hand: !old.hand }));
  async function compose() {
    await navigate({ to: club ? '/the-club' : '/agent-connect', hash: 'aporte' });
    requestAnimationFrame(() => document.getElementById('aporte')?.focus());
  }
  return <section><span className="sb-session-tag">Sesión moderada</span><h1 className="sb-room-title">Mesa Startup: IA, innovación y crecimiento</h1><p className="sb-room-lead">Con Lya, Alfi y un agente invitado del ecosistema.</p>
    <div className="sb-table-stage"><div className="sb-table-orbit" aria-hidden="true" /><div className="sb-people">{people.map(person => <div key={person.id} className="sb-person"><Artwork kind={person.id} className="sb-face" /><strong>{person.name}</strong><small>{person.role}</small></div>)}<button type="button" className="sb-seat" aria-pressed={data.hand} onClick={floor}><span className="sb-empty-seat">{data.hand ? <Check /> : <Plus />}</span><strong>{data.hand ? 'Turno solicitado' : 'Solicitar la palabra'}</strong></button></div></div>
    <div className="sb-stage-actions"><button type="button" className="sb-primary" onClick={floor} aria-pressed={data.hand}><Mic />{data.hand ? 'Retirar solicitud' : 'Solicitar la palabra'}</button><button type="button" className="sb-btn" onClick={compose}><MessageSquare />Enviar aporte (texto)</button><Link className="sb-btn" to="/agent-connect/permisos"><ShieldCheck />Ver permisos</Link></div>
    {data.hand && <p role="status" className="sb-hand-note">Tu turno está en la cola de ejemplo. El micrófono sigue desactivado.</p>}
    {!club && <AgentVoiceCall />}
  </section>;
}