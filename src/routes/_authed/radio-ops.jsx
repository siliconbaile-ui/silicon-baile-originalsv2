import { Outlet, createFileRoute, useRouterState } from '@tanstack/react-router';
import PageTabs from '@/components/silicon/PageTabs';

const TABS = [['Salud', '/radio-ops'], ['Programas', '/radio-ops/programas'], ['Archivos', '/radio-ops/archivos'], ['Señal', '/radio-ops/senal'], ['Emisiones y contingencias', '/radio-ops/contingencias'], ['Integraciones', '/radio-ops/integraciones'], ['ElevenLabs', '/radio-ops/elevenlabs']];

export const Route = createFileRoute('/_authed/radio-ops')({ component: RadioOpsLayout });

function RadioOpsLayout() {
  const path = useRouterState({ select: state => state.location.pathname.replace(/\/$/, '') });
  const active = TABS.find(([, to]) => to === path)?.[0];
  return <section className="mx-auto grid max-w-7xl gap-6 pb-12">
    <header>
      <p className="sb-eyebrow">Radio Operations Center · privado</p>
      <h1 className="sb-h1">Operación de Orbital Radio</h1>
      <p className="sb-lead max-w-3xl">Programas, originales, señal, emisiones y contingencias. Nada de este centro se muestra a los oyentes.</p>
    </header>
    <PageTabs items={TABS} active={active} label="Secciones del centro de operaciones" className="justify-start" />
    <Outlet />
  </section>;
}
