export default function ArchivosPicker({ opciones, value, onChange }) {
  if (!opciones.length) return <p className="text-xs text-muted-foreground">Cuando haya originales autorizados podrás asociarlos a este bloque para escucharlos a la carta.</p>;
  const toggle = id => onChange(value.includes(id) ? value.filter(v => v !== id) : [...value, id]);
  return <fieldset className="grid gap-2">
    <legend className="mb-1 text-[.95em]">Originales autorizados del bloque</legend>
    <div className="flex flex-wrap gap-2">{opciones.map(a => <button key={a.id} type="button" className="sb-ctl-chip" aria-pressed={value.includes(a.id)} onClick={() => toggle(a.id)}>{a.titulo}</button>)}</div>
  </fieldset>;
}