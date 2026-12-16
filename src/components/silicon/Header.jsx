import { Link } from '@tanstack/react-router';
import { CircleUserRound, Menu, Orbit } from 'lucide-react';
import { useSilicon } from '@/lib/silicon-session';
import { ThemeToggle } from './AstraTheme';
import ElevenLabsLogo from '@/components/silicon/elevenlabs/ElevenLabsLogo';
const captions = { network: ['Startup Network 2027', 'Radio · Startups · Agentes · Comunidad'], radio: ['Orbital Radio', 'Radio · Podcasts · Música · Startups'] };
export default function Header({ mode, roomName, station = false }) {
  const { open } = useSilicon();
  return <header className="sb-mast">
    <button type="button" className="sb-menu sb-icon" aria-label="Abrir navegación" onClick={() => open({ kind: 'menu', title: 'Navegación', description: 'Secciones de SiliconBaile Originals' })}><Menu /></button>
    <Link to="/" className="sb-brand" aria-label="SiliconBaile Originals, inicio"><strong>SILICONBAILE</strong><i aria-hidden="true">/</i><span>ORIGINALS</span></Link>
    <div className="sb-context">
      {station && <Orbit className="sb-context-orbit" aria-hidden="true" />}
      <div><strong>{station ? 'Escuchar' : roomName || captions[mode][0]}</strong></div>
    </div>
    <div className="sb-head-end">{!roomName && !station && <span className="sb-demo-note">Concepto de diseño · datos de ejemplo</span>}
      <button type="button" className="sb-policy sb-el-chip" aria-label="Acerca de ElevenLabs" onClick={() => open({ title: 'Voz y agentes: ElevenLabs', description: 'ElevenLabs es el proveedor exclusivo de voz, agentes, música y transcripción de SiliconBaile. El nombre y el logotipo se usan según su kit de marca.' })}><span className="sb-el-plate" aria-hidden="true"><ElevenLabsLogo variant="symbol" /></span><ElevenLabsLogo /></button>
      <ThemeToggle />
      <Link to="/mi-startup-passport" className="sb-profile" aria-label="Abrir mi Startup Passport"><CircleUserRound /></Link>
    </div>
  </header>;
}
