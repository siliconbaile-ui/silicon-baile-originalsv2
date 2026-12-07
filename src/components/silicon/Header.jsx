import { Link } from '@tanstack/react-router';
import { CircleUserRound, Menu } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
import ElevenLabsLogo from '@/components/silicon/elevenlabs/ElevenLabsLogo';
const captions = { network: ['Startup Network 2027', 'Radio · Startups · Agentes · Comunidad'], radio: ['Orbital Radio', 'Radio · Podcasts · Música · Startups'], room: ['Agent Connect / The Club', 'Personas y agentes colaborando por el ecosistema startup.'] };
export default function Header({ mode }) {
  const { open } = useSilicon();
  return <header className="sb-mast">
    <button type="button" className="sb-menu sb-icon" aria-label="Abrir navegación" onClick={() => open({ kind: 'menu', title: 'Navegación', description: 'Concepto de diseño · datos de ejemplo' })}><Menu /></button>
    <Link to="/" className="sb-brand" aria-label="SiliconBaile Originals, inicio"><strong>SILICONBAILE</strong><i aria-hidden="true">/</i><span>ORIGINALS</span></Link>
    <div className="sb-context"><strong>{captions[mode][0]}</strong><small>{captions[mode][1]}</small></div>
    <div className="sb-head-end"><span className="sb-demo-note">Concepto de diseño · datos de ejemplo</span>
      <button type="button" className="sb-policy sb-el-chip" aria-label="Acerca de ElevenLabs" onClick={() => open({ title: 'Voz y agentes: ElevenLabs', description: 'ElevenLabs es el proveedor exclusivo de voz, agentes, música y transcripción de SiliconBaile. El nombre y el logotipo se usan según su kit de marca.' })}><span className="sb-el-plate" aria-hidden="true"><ElevenLabsLogo variant="symbol" /></span><ElevenLabsLogo /></button>
      <Link to="/mi-startup-passport" className="sb-profile" aria-label="Abrir mi Startup Passport de ejemplo"><CircleUserRound /></Link>
    </div>
  </header>;
}