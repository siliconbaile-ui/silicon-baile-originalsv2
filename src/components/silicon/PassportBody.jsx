import { Link } from '@tanstack/react-router';
import { Play } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
import IdleTimeline from '@/components/silicon/IdleTimeline';
export default function PassportBody({ company: s, tab }) {
  const { open, data } = useSilicon();
  if (tab === 'Resumen') return <div className="sb-pass-section"><h3 className="sb-pitch-title">Pitch del fundador (aprobado)</h3>
    <button type="button" className="sb-pitch" aria-label={`Consultar disponibilidad del pitch de ejemplo de ${s.name}`} onClick={() => open({ title: `Pitch del fundador · ${s.name}`, description: 'El estado «aprobado» y la duración de 01:00 pertenecen a la ficha de ejemplo. No hay un audio real verificado para reproducir.', items: [s.about] })}><span className="sb-pitch-play"><Play aria-hidden="true" /></span><IdleTimeline /><time>01:00</time></button>
  </div>;
  if (tab === 'Capítulo') return <div className="sb-pass-section sb-detail-stack"><h3 className="sb-h3">El capítulo de {s.name}</h3><p className="sb-note">Sin capítulo publicado. La escucha requiere una versión con archivo y derechos verificados.</p><button type="button" className="sb-btn" onClick={() => open({ kind: 'draft', title: `Podcast Factory · ${s.name}`, field: 'Brief del capítulo', description: 'Prepara un brief local. No se produce, graba ni distribuye audio.' })}>Preparar brief</button></div>;
  if (tab === 'Agente') return <div className="sb-pass-section sb-detail-stack"><h3 className="sb-h3">Agente de {s.name}</h3><p className="sb-note">{s.id === 'andes' ? 'Participante de ejemplo de la mesa Startup. No tiene acceso a herramientas externas.' : 'No hay un agente registrado para este perfil de ejemplo.'}</p><Link className="sb-btn" to="/agent-connect" search={{ espacio: 'mesa' }}>Ver mesa de Agent Connect</Link></div>;
  const relation = data.relations[s.id];
  return <div className="sb-pass-section sb-detail-stack"><h3 className="sb-h3">Conexiones de {s.name}</h3><p className="sb-note">{relation === 'accepted' ? 'Conexión aceptada en esta demostración.' : relation === 'pending' ? 'Solicitud local pendiente de aceptación.' : 'Sin conexión en esta pestaña. Las conexiones requieren consentimiento bilateral.'}</p><Link className="sb-btn" to={relation === 'accepted' ? '/mis-conexiones' : '/solicitudes'}>{relation === 'accepted' ? 'Mis conexiones' : 'Ver solicitudes'}</Link></div>;
}
