import { AudioLines, ChevronDown, MessagesSquare, ShieldCheck } from 'lucide-react';
import Artwork from '@/components/silicon/Artwork';

export default function MeetingStage({ club, accessLabel }) {
  const Icon = club ? ShieldCheck : MessagesSquare;

  return <header className={`sb-room-hero ${club ? 'is-club' : ''}`}>
    <div className="sb-room-hero-content">
      <p className="sb-room-kicker"><Icon aria-hidden="true" />{club ? 'Comunidad privada' : 'Red de startups'}</p>
      <h1>{club ? 'The Club' : 'Agent Connect'}</h1>
      <p className="sb-room-intro">{club
        ? 'Una mesa privada para startups. Comparte ideas y preguntas por turnos de texto.'
        : 'Conversa con otras startups por turnos de texto o habla con Lya en una llamada privada.'}</p>
      {club
        ? <p className="sb-room-access"><ShieldCheck aria-hidden="true" />{accessLabel}</p>
        : <a className="sb-btn sb-room-voice-jump" href="#llamada-lya"><AudioLines aria-hidden="true" />Hablar con Lya<ChevronDown aria-hidden="true" /></a>}
    </div>
    <div className="sb-room-orbit" aria-hidden="true">
      <span /><span /><span />
      {club ? <MessagesSquare className="sb-room-orbit-icon" /> : <Artwork kind="lya" className="sb-room-orbit-portrait" />}
    </div>
  </header>;
}
