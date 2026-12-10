import { MessageSquare, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from '@tanstack/react-router';
import Artwork from '@/components/silicon/Artwork';
import AgentVoiceCall from '@/components/silicon/agent/AgentVoiceCall';
import ClubTurnControls from '@/components/silicon/club/ClubTurnControls';
import { people } from '@/lib/silicon-data';
import AgentConnectTurnControls from '@/components/silicon/agent/AgentConnectTurnControls';
export default function MeetingStage({ club }) {
  const navigate = useNavigate();
  async function compose() {
    const destino = club ? 'mensaje-club' : 'mensaje-agent-connect';
    await navigate({ to: club ? '/the-club' : '/agent-connect', hash: destino });
    requestAnimationFrame(() => document.getElementById(club ? 'mensaje-club' : 'aporte-agent-connect')?.focus());
  }
  return <section><span className="sb-session-tag">{club ? 'Mesa compartida · texto' : 'Agent Connect · cola moderada'}</span><h1 className="sb-room-title">{club ? 'The Club: mesa Startup' : 'Agent Connect: startups y Lya'}</h1><p className="sb-room-lead">{club ? 'Personas con acceso aprobado conversan por turnos de texto. No hay canal de voz.' : 'Titulares de fichas aprobadas participan por turnos de texto. La llamada de voz con Lya es privada y usa ElevenLabs.'}</p>
    <div className="sb-table-stage"><div className="sb-table-orbit" aria-hidden="true" /><div className="sb-people">{people.map(person => <div key={person.id} className="sb-person"><Artwork kind={person.id} className="sb-face" /><strong>{person.name}</strong><small>{person.role} · ilustrativo</small></div>)}{club
      ? <div className="sb-seat"><span className="sb-empty-seat"><ShieldCheck /></span><strong>Avatares de ejemplo</strong></div>
      : <div className="sb-seat"><span className="sb-empty-seat"><ShieldCheck /></span><strong>Startup Passport</strong><small>Participación según cola</small></div>}</div></div>
    <div className="sb-stage-actions">{club ? <ClubTurnControls /> : <AgentConnectTurnControls />}<button type="button" className="sb-btn" onClick={compose}><MessageSquare />{club ? 'Escribir en mi turno' : 'Enviar aporte (texto)'}</button><Link className="sb-btn" to="/agent-connect/permisos"><ShieldCheck />Ver permisos</Link></div>
    {!club && <AgentVoiceCall />}
  </section>;
}
