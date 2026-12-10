import { ChevronDown } from 'lucide-react';

const campos = [['País', 'pais', 'Todos'], ['Sector', 'sector', 'Todos'], ['Etapa', 'etapa', 'Todas']];

export default function DirectoryFilters({ search, change, opciones }) {
  return <div className="grid gap-2">
    <div className="sb-filters flex-wrap !my-0">
      {campos.map(([label, key, all]) => <label className="sb-filter min-w-28" key={key}>
        <span>{label}</span>
        <select value={search[key] || ''} onChange={e => change({ [key]: e.target.value })}>
          <option value="">{all}</option>
          {search[key] && !opciones[key].includes(search[key]) && <option>{search[key]}</option>}
          {opciones[key].map(valor => <option key={valor}>{valor}</option>)}
        </select>
        <ChevronDown aria-hidden="true" />
      </label>)}
    </div>
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="grid gap-1 sb-note">Buscar startups
        <input type="search" className="sb-input" value={search.q || ''} maxLength={100}
          placeholder="Nombre o actividad" onChange={e => change({ q: e.target.value })} />
      </label>
      <label className="grid gap-1 sb-note">Interés declarado
        <input type="search" className="sb-input" value={search.interes || ''} maxLength={100}
          placeholder="Pilotos, inversión o alianzas" onChange={e => change({ interes: e.target.value })} />
      </label>
    </div>
  </div>;
}
