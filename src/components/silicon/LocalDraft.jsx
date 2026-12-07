import { useState } from 'react';
import { useSilicon } from '@/lib/silicon-session';
export default function LocalDraft({ item }) {
  const { data, update } = useSilicon();
  const [value, setValue] = useState(data.drafts[item.title] || '');
  const [message, setMessage] = useState('');
  function save(event) {
    event.preventDefault();
    if (!value.trim()) return;
    update(old => ({ drafts: { ...old.drafts, [item.title]: value.trim() } }));
    setMessage('Borrador guardado en esta pestaña.');
  }
  return <form onSubmit={save} className="sb-form"><label className="sb-field">{item.field}<textarea required maxLength={1800} rows={5} value={value} onChange={event => { setValue(event.target.value); setMessage(''); }} /></label>
    <p className="sb-note">Solo en esta pestaña. No incluyas información personal.</p>
    <button className="sb-primary" disabled={!value.trim()}>Guardar borrador</button><p role="status" className="text-mint">{message}</p>
  </form>;
}