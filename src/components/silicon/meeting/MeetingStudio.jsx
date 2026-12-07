import { Link } from '@tanstack/react-router';
import { PhoneCall } from 'lucide-react';
import ActaCard from '@/components/silicon/meeting/ActaCard';
import ElevenLabsStrip from '@/components/silicon/elevenlabs/ElevenLabsStrip';

export default function MeetingStudio({ data }) {
  const { actas, esAdmin } = data;
  return <div className="grid gap-4 p-4 md:p-6">
    <header className="grid gap-2">
      <h1 className="sb-h2">Meeting Studio</h1>
      <p className="sb-note">Actas de las reuniones con Lya: resumen, propuestas, borradores de acuerdos y próximos pasos. {esAdmin ? 'Como administración ves las actas de todas las personas.' : 'Solo tú y la administración ven tus actas.'}</p>
      <div><Link to="/agent-connect" className="sb-primary inline-flex"><PhoneCall />Nueva reunión con Lya</Link></div>
    </header>
    {actas.length === 0
      ? <p className="sb-surface p-4 text-sm text-muted-foreground">Aún no hay actas. Llama a Lya y, al colgar, pulsa "Generar acta de la reunión".</p>
      : <div className="grid gap-3">{actas.map(a => <ActaCard key={a.id} acta={a} />)}</div>}
    <ElevenLabsStrip texto="Cada reunión con Lya se sostiene con ElevenAgents y su acta se redacta desde la conversación." />
  </div>;
}