import { DIAS, DIA_CORTO, DIA_KEYS } from '@/lib/radio-constantes';

export default function DiasPicker({ value, onChange }) {
  const toggle = dia => onChange(value.includes(dia) ? value.filter(d => d !== dia) : DIA_KEYS.filter(k => k === dia || value.includes(k)));
  return <fieldset className="grid gap-2">
    <legend className="mb-1 text-[.95em]">Días de emisión</legend>
    <div className="flex flex-wrap gap-2">{DIAS.map(([key, label]) => <button key={key} type="button" className="sb-ctl-chip" aria-pressed={value.includes(key)} aria-label={label} onClick={() => toggle(key)}>{DIA_CORTO[key]}</button>)}</div>
  </fieldset>;
}