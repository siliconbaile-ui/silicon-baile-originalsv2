import { useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { Orbit } from 'lucide-react';
import { startups, networkTabs } from '@/lib/silicon-data';
import PageTabs from '@/components/silicon/PageTabs';
import CompanyRow from '@/components/silicon/CompanyRow';
import Passport from '@/components/silicon/Passport';
import Relations from '@/components/silicon/Relations';
import PersonalPassport from '@/components/silicon/PersonalPassport';
import RealDirectory from '@/components/silicon/connect/RealDirectory';
import RealRelations from '@/components/silicon/connect/RealRelations';
import ElevenLabsPlatforms from '@/components/silicon/elevenlabs/ElevenLabsPlatforms';

export default function NetworkPage({ section = 'Directorio', tab = 'Resumen', search = {} }) {
  const navigate = useNavigate();
  const [ejemplosAbiertos, setEjemplosAbiertos] = useState(Boolean(search.empresa || tab !== 'Resumen'));
  const directorio = section === 'Directorio';
  const selected = startups.find(s => s.id === search.empresa) ?? startups[0];
  const mostrarPassport = !directorio || ejemplosAbiertos;
  function change(fields) {
    navigate({ to: '.', search: { ...search, ...fields }, replace: true, resetScroll: false });
  }
  async function choose(s) {
    await navigate({ to: '.', search: { ...search, empresa: s.id }, replace: true, resetScroll: false });
    if (window.matchMedia('(max-width:760px)').matches) document.getElementById('startup-passport')?.scrollIntoView({ block: 'start' });
  }
  return <div className="sb-network">
    <section className={mostrarPassport ? undefined : 'col-span-full'}>
      <header>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="sb-h1">Startup Connect</h1>
          {directorio && <Link to="/orbital-radio" hash="salon-orbital" preload={false}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-orange-300/40 bg-orange-300/10 px-4 text-sm font-medium text-orange-200 hover:bg-orange-300/20 focus-visible:outline-2">
            <Orbit size={18} aria-hidden="true"/>Salón 3D
          </Link>}
        </div>
        <p className="sb-lead">Descubre, conecta y colabora con startups de América Latina.</p>
      </header>
      <PageTabs items={networkTabs} active={section} label="Secciones de Startup Connect" className="sb-network-tabs" search={search} />
      {directorio && <>
        <RealDirectory search={search} change={change} />
        <details className="mt-6" open={ejemplosAbiertos} onToggle={event => setEjemplosAbiertos(event.currentTarget.open)}>
          <summary className="sb-eyebrow cursor-pointer">Perfiles de ejemplo</summary>
          <ul className="sb-directory mt-3" aria-label="Directorio de startups de ejemplo">
            {startups.map(s => <CompanyRow company={s} selected={s.id === selected.id} choose={choose} key={s.id} />)}
          </ul>
        </details>
      </>}
      {(section === 'Solicitudes' || section === 'Mis conexiones') && <>
        <RealRelations requests={section === 'Solicitudes'} />
        <Relations requests={section === 'Solicitudes'} />
      </>}
      {section === 'Mi Startup Passport' && <PersonalPassport />}
    </section>
    {mostrarPassport && <Passport company={selected} tab={tab} search={search} />}
    {directorio && ejemplosAbiertos && <ElevenLabsPlatforms />}
  </div>;
}
