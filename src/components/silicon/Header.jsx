import { Link } from '@tanstack/react-router';
import { CircleUserRound, Menu } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
const captions = { network: ['Startup Network 2027', 'Radio · Startups · Agentes · Comunidad'], radio: ['Orbital Radio 24/7', 'Radio · Podcasts · Música · Startups'], room: ['Agent Connect / The Club', 'Personas y agentes colaborando por el ecosistema startup.'] };
export default function Header({ mode }) {
  const { open } = useSilicon();
  return <header className="sb-mast">
    <button type="button" className="sb-menu sb-icon" aria-label="Abrir navegación" onClick={() => open({ kind: 'menu', title: 'Navegación', description: 'Concepto de diseño · datos de ejemplo' })}><Menu /></button>
    <Link to="/" className="sb-brand" aria-label="SiliconBaile Originals, inicio"><strong>SILICONBAILE</strong><i aria-hidden="true">/</i><span>ORIGINALS</span></Link>
    <div className="sb-context"><strong>{captions[mode][0]}</strong><small>{captions[mode][1]}</small></div>
    <div className="sb-head-end"><span className="sb-demo-note">Concepto de diseño · datos de ejemplo</span>
      <button type="button" className="sb-policy" onClick={() => open({ title: 'ElevenLabs-only', description: 'ElevenLabs es el proveedor previsto para la voz. En este prototipo no se generan voces, no se usa el micrófono ni se conecta un proveedor alternativo.' })}>ElevenLabs-only</button>
      <Link to="/mi-startup-passport" className="sb-profile" aria-label="Abrir mi Startup Passport de ejemplo"><CircleUserRound /></Link>
    </div>
  </header>;
}