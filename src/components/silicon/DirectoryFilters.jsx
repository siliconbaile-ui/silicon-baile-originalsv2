import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { startups } from '@/lib/silicon-data';
const fields = [['País', 'pais', 'country', 'Todos'], ['Sector', 'sector', 'sector', 'Todos'], ['Etapa', 'etapa', 'stage', 'Todas']];
export default function DirectoryFilters({ search, change }) {
  const [expanded, setExpanded] = useState(Boolean(search.q));
  const input = useRef(null);
  useEffect(() => { if (expanded) input.current?.focus(); }, [expanded]);
  return <><div className="sb-filters">{fields.map(([label, key, prop, all]) => <label className="sb-filter" key={key}><span>{label}</span>
    <select value={search[key] || ''} onChange={e => change({ [key]: e.target.value })} aria-label={`Filtrar por ${label.toLowerCase()}`}><option value="">{all}</option>{[...new Set(startups.map(s => s[prop]))].map(v => <option key={v}>{v}</option>)}</select><ChevronDown aria-hidden="true" /></label>)}
    <button type="button" className="sb-search-toggle sb-icon" aria-label={expanded ? 'Cerrar búsqueda' : 'Buscar startups'} aria-expanded={expanded} aria-controls="startup-search" onClick={() => { if (expanded) change({ q: '' }); setExpanded(!expanded); }}><Search /></button></div>
    {expanded && <div id="startup-search" className="sb-search-box"><input ref={input} type="search" className="sb-input" value={search.q || ''} maxLength={100} aria-label="Buscar por nombre o actividad" placeholder="Busca por nombre o actividad…" onChange={e => change({ q: e.target.value })} onKeyDown={e => { if (e.key === 'Escape') { change({ q: '' }); setExpanded(false); } }} /></div>}
  </>;
}