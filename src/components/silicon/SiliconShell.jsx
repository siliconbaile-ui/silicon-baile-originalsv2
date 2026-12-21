import { useState } from 'react';
import { MixPanel } from './player/mix-panel';
import { useRouterState } from '@tanstack/react-router';
import SiliconSession from '@/lib/silicon-session';
import AudioEngine from '@/lib/audio-engine';
import AgentCallProvider from '@/lib/agent-call';
import AgentCallDock from '@/components/silicon/agent/AgentCallDock';
import Header from '@/components/silicon/Header';
import Navigation from '@/components/silicon/Navigation';
import PlayerBar from '@/components/silicon/PlayerBar';
import PrototypeDialog from '@/components/silicon/PrototypeDialog';
import StackFooter from '@/components/silicon/StackFooter';
import Vistas from './Vistas';

export default function SiliconShell({ children }) {
  const [openMix, setOpenMix] = useState(null);
  const path = useRouterState({ select: state => state.location.pathname });
  const room = path.startsWith('/agent-connect') || path === '/the-club';
  const station = path === '/orbital-radio';
  const radio = station || path === '/a-la-carta' || path.startsWith('/episodios/');
  const active = path === '/servicios' ? 'Servicios' : path.startsWith('/control') ? 'Control interno' : path === '/podcast-factory' ? 'Podcast Factory' : path === '/meeting-studio' ? 'Meeting Studio' : path === '/continuidad' ? 'Continuidad' : path.startsWith('/radio-ops') ? 'Radio Ops'
    : room ? (path === '/the-club' ? 'The Club' : 'Agent Connect') : radio ? 'Orbital Radio' : 'Startup Connect';
  return <SiliconSession><AudioEngine><AgentCallProvider><MixPanel.Provider value={setOpenMix}><div className={`sb-shell ${room ? 'sb-room-mode' : station ? 'sb-radio-mode' : ''}`}>
    <a href="#contenido" className="sb-skip">Ir al contenido</a><Header mode={room ? 'room' : radio ? 'radio' : 'network'} roomName={room || !radio ? active : undefined} station={station} />
    <div className="sb-body">
      <aside className="sb-sidebar"><Navigation active={active} /></aside>
      {station ? <main id="contenido" tabIndex={-1} className="sb-main">{children}</main> : <div className="sb-workspace">
        <Vistas as="main" id="contenido" tabIndex={-1} className="sb-main sb-content-pane" ruta={path}>{children}</Vistas>
        <StackFooter />
      </div>}
    </div>
    <PlayerBar openMix={openMix} room={room} station={station} /><PrototypeDialog active={active} /><AgentCallDock />
  </div></MixPanel.Provider></AgentCallProvider></AudioEngine></SiliconSession>;
}
