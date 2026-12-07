import { useNavigate } from '@tanstack/react-router';
import { startups, networkTabs } from '@/lib/silicon-data';
import PageTabs from '@/components/silicon/PageTabs';
import DirectoryFilters from '@/components/silicon/DirectoryFilters';
import CompanyRow from '@/components/silicon/CompanyRow';
import Passport from '@/components/silicon/Passport';
import Relations from '@/components/silicon/Relations';
import PersonalPassport from '@/components/silicon/PersonalPassport';
import RealDirectory from '@/components/silicon/connect/RealDirectory';
import RealRelations from '@/components/silicon/connect/RealRelations';
import ElevenLabsPlatforms from '@/components/silicon/elevenlabs/ElevenLabsPlatforms';
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export default function NetworkPage({ section = 'Directorio', tab = 'Resumen', search = {} }) {
  const navigate = useNavigate();
  const list = startups.filter(s => (!search.pais || s.country === search.pais) && (!search.sector || s.sector === search.sector) && (!search.etapa || s.stage === search.etapa) && normalize([s.name, s.sector, s.country, s.about].join(' ')).includes(normalize(search.q || '')));
  const visible = section === 'Directorio' ? list : startups;
  const selected = visible.find(s => s.id === search.empresa) || visible[0];
  function change(fields) { navigate({ to: '.', search: { ...search, ...fields }, replace: true, resetScroll: false }); }
  async function choose(s) {
    await navigate({ to: '.', search: { ...search, empresa: s.id }, replace: true, resetScroll: false });
    if (window.matchMedia('(max-width:760px)').matches) document.getElementById('startup-passport')?.scrollIntoView({ block: 'start' });
  }
  return <div className="sb-network"><section><header><h1 className="sb-h1">Startup Connect</h1><p className="sb-lead">Descubre, conecta y colabora con startups de América Latina.</p></header>
    <PageTabs items={networkTabs} active={section} label="Secciones de Startup Connect" className="sb-network-tabs" search={search} />
    {section === 'Directorio' && <><RealDirectory /><h2 className="sb-eyebrow mt-6">Perfiles de ejemplo</h2><DirectoryFilters search={search} change={change} />{list.length ? <ul className="sb-directory" aria-label="Directorio de startups de ejemplo">{list.map(s => <CompanyRow company={s} selected={s.id === selected?.id} choose={choose} key={s.id} />)}</ul> : <div className="sb-empty" role="status"><p>No hay startups que coincidan con esta búsqueda.</p><button type="button" className="sb-btn mt-3" onClick={() => navigate({ to: '/', search: {} })}>Limpiar filtros</button></div>}</>}
    {(section === 'Solicitudes' || section === 'Mis conexiones') && <><RealRelations requests={section === 'Solicitudes'} /><Relations requests={section === 'Solicitudes'} /></>}
    {section === 'Mi Startup Passport' && <PersonalPassport />}
  </section>{selected && <Passport company={selected} tab={tab} search={search} />}{section === 'Directorio' && <ElevenLabsPlatforms />}</div>;
}