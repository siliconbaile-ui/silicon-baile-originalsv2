import { Bot, CircleCheck, CalendarDays } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { useSilicon } from '@/lib/silicon-session';
import SessionAgenda from '@/components/silicon/SessionAgenda';
export default function RoomSidebar({ club = false }) {
  const { open } = useSilicon();
  return <aside className="sb-room-aside"><section className="sb-surface sb-room-box"><div className="sb-agent-identity"><span className="sb-bot"><Bot aria-hidden="true" /></span><div><h2>{club ? 'Participante de ejemplo' : 'Agente de ejemplo'}</h2><strong>AndesAI</strong></div></div>
    <ul className="sb-verifications" aria-label="Estados de ejemplo, no verificaciones reales">{(club ? ['Perfil ilustrativo, no conectado', 'Sin agente externo autenticado', 'Sin canal de voz'] : ['Identidad no verificada', 'Permisos solo de ejemplo', 'En revisión editorial']).map(v => <li key={v}><CircleCheck aria-hidden="true" />{v}</li>)}</ul>
    <button type="button" className="sb-scope" onClick={() => open({ title: 'Alcance de capacidades · AndesAI', description: 'Perfil ficticio. Las etiquetas ilustran la ficha de un agente registrado; no se ha autenticado un agente externo.', items: ['Participación: lectura del guion de ejemplo.', 'Herramientas y conexiones externas: ninguna.', 'Micrófono, grabación y emisión: desactivados.'] })}>Ver alcance de capacidades</button></section>
    <section className="sb-surface sb-room-box"><div className="sb-agenda-title"><h2 className="sb-panel-heading"><CalendarDays />Próximas sesiones</h2><Link to="/agent-connect/sesiones">Ver agenda</Link></div><SessionAgenda /></section>
  </aside>;
}
