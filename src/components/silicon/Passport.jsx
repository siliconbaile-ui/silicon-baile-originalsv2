import { Link } from '@tanstack/react-router';
import { Link as Chain, Mic } from 'lucide-react';
import Artwork from '@/components/silicon/Artwork';
import PageTabs from '@/components/silicon/PageTabs';
import PassportBody from '@/components/silicon/PassportBody';
import { passportTabs } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function Passport({ company: s, tab, search }) {
  const { data, open } = useSilicon();
  const relation = data.relations[s.id];
  const nextSearch = { ...search, empresa: s.id };
  return <aside className="sb-passport" id="startup-passport" aria-label={`Startup Passport de ${s.name}`}>
    <section className="sb-passport-box sb-surface"><header className="sb-passport-heading"><Artwork kind={s.id} className="sb-passport-art" /><div><div className="sb-eyebrow">Startup Passport</div><h2 className="sb-passport-name">{s.name}</h2><p className="sb-passport-meta">{s.country} · {s.sector} · Etapa: {s.stage}</p><p className="sb-passport-desc">{s.about}</p></div></header>
      <PageTabs items={passportTabs} active={tab} label="Secciones del Startup Passport" className="sb-pass-tabs" search={nextSearch} /><PassportBody company={s} tab={tab} />
    </section>
    <div className="sb-pass-actions">{relation ? <Link className="sb-primary" to={relation === 'accepted' ? '/mis-conexiones' : '/solicitudes'}><Chain />{relation === 'accepted' ? 'Ver conexión' : 'Ver solicitud'}</Link> : <button type="button" className="sb-primary" onClick={() => open({ kind: 'request', title: 'Solicitar conexión', description: `Solicitud de demostración para ${s.name}.`, company: s })}><Chain />Solicitar conexión</button>}
      <Link to="/startup-connect/capitulo" search={nextSearch} className="sb-btn"><Mic />Escuchar su capítulo</Link>
    </div>
    <section className="sb-opps"><h3 className="sb-eyebrow">Oportunidades</h3><div className="sb-chips">{s.needs.map(need => <span key={need} className="sb-chip">{need}</span>)}</div></section>
  </aside>;
}