import { Bookmark } from 'lucide-react';
import Artwork from '@/components/silicon/Artwork';
import { useSilicon } from '@/lib/silicon-session';
export default function CompanyRow({ company: s, selected, choose }) {
  const { data, update } = useSilicon();
  const saved = data.saved.includes(s.id);
  return <li className={`sb-company-row ${selected ? 'is-selected' : ''}`}>
    <button type="button" className="sb-company-choice" onClick={() => choose(s)} aria-label={`Ver Startup Passport de ${s.name}`} aria-pressed={selected} aria-controls="startup-passport">
      <Artwork kind={s.id} className="sb-thumb" />
      <span className="sb-company-text"><span className="sb-company-top"><strong className="sb-company-name">{s.name}</strong><span className={`sb-stage ${s.stage === 'Pre-Seed' ? 'warm' : ''}`}>{s.stage}</span></span>
        <small>{s.country} · {s.sector}</small><span className="sb-company-caption text-muted-foreground">{s.short}</span>
      </span>
    </button>
    <button type="button" className="sb-icon sb-save" aria-pressed={saved} aria-label={`${saved ? 'Quitar de guardados' : 'Guardar empresa'}: ${s.name}`} onClick={() => update(old => ({ saved: old.saved.includes(s.id) ? old.saved.filter(id => id !== s.id) : [...old.saved, s.id] }))}><Bookmark aria-hidden="true" /></button>
  </li>;
}