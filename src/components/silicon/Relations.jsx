import { Link } from '@tanstack/react-router';
import { startups } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function Relations({ requests }) {
  const { data, setRelation } = useSilicon();
  const rows = startups.filter(s => data.relations[s.id] === (requests ? 'pending' : 'accepted'));
  if (!rows.length) return null;
  return <div aria-live="polite">{rows.length ? <><h2 className="sb-eyebrow mt-6">Ejemplos de esta pestaña</h2><p className="sb-note mt-1">Solo datos de ejemplo. No hay contactos reales.</p>{rows.map(s => <article className="sb-relation sb-surface" key={s.id}><h2 className="sb-h3">{s.name}</h2><p>{requests ? 'Solicitud de ejemplo pendiente.' : 'Conexión aceptada en la demostración.'}</p><div className="sb-rel-actions"><Link className="sb-small-btn" to="/" search={{ empresa: s.id }}>Ver Passport</Link>{requests && <><button type="button" className="sb-small-btn" onClick={() => setRelation(s.id, 'accepted')}>Simular aceptación</button><button type="button" className="sb-small-btn" onClick={() => setRelation(s.id, null)}>Retirar solicitud</button></>}</div></article>)}</> : <div className="sb-empty"><p>{requests ? 'Aún no hay solicitudes en esta pestaña.' : 'Aún no hay conexiones aceptadas.'}</p><p>{requests ? 'Selecciona una startup del directorio y solicita una conexión de ejemplo.' : 'Una conexión necesita la aceptación de ambas partes.'}</p><Link to={requests ? '/' : '/solicitudes'} className="sb-small-btn mt-3">{requests ? 'Volver al directorio' : 'Ver solicitudes'}</Link></div>}</div>;
}