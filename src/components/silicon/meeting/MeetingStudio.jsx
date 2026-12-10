import { Link } from '@tanstack/react-router';
import { PhoneCall } from 'lucide-react';
import ActaCard from '@/components/silicon/meeting/ActaCard';
import ElevenLabsStrip from '@/components/silicon/elevenlabs/ElevenLabsStrip';

export default function MeetingStudio({ data }) {
  const { actas, esAdmin } = data;
  const totalTareas = actas.reduce((total, acta) => total + (Array.isArray(acta.tareas) ? acta.tareas.length : 0), 0);
  return <div className="grid gap-4 p-4 md:p-6">
    <header className="grid gap-2">
      <h1 className="sb-h2">Meeting Studio</h1>
      <p className="sb-note">Actas de tus llamadas privadas con Lya: resumen, acuerdos y tareas identificadas. No es una sala multiusuario y la llamada no se publica en Orbital Radio. {esAdmin ? 'Como administración ves las actas de todas las personas.' : 'Solo tú y la administración ven tus actas.'}</p>
      <div><Link to="/agent-connect" className="sb-primary inline-flex"><PhoneCall />Nueva reunión con Lya</Link></div>
    </header>
    <section className="grid gap-3 sm:grid-cols-2" aria-label="Resumen de Meeting Studio">
      <article className="sb-surface grid gap-1 p-4"><span className="sb-eyebrow">Actas visibles</span><strong className="sb-h3">{actas.length}</strong><p className="sb-note">Últimas actas de esta cuenta. Se guardan solo cuando lo solicitas.</p></article>
      <article className="sb-surface grid gap-1 p-4"><span className="sb-eyebrow">Tareas en estas actas</span><strong className="sb-h3">{totalTareas}</strong><p className="sb-note">Acciones explícitas extraídas de las conversaciones visibles.</p></article>
    </section>
    {actas.length === 0
      ? <p className="sb-surface p-4 text-sm text-muted-foreground">Aún no hay actas guardadas. Al terminar una llamada con Lya, revisa el consentimiento y solicita la generación del acta si quieres guardarla aquí.</p>
      : <div className="grid gap-3">{actas.map(a => <ActaCard key={a.id} acta={a} />)}</div>}
    <ElevenLabsStrip texto="Lya conversa por ElevenAgents. El acta se procesa con IA de Base44 solo cuando la solicitas." />
  </div>;
}

