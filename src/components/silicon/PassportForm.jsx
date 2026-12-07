import { useState } from 'react';
import { useSilicon } from '@/lib/silicon-session';
export default function PassportForm() {
  const { data, update } = useSilicon();
  const [form, setForm] = useState(data.passport || { name: '', country: '', activity: '' });
  const [saved, setSaved] = useState(false);
  const field = key => ({ value: form[key], onChange: e => { setForm({ ...form, [key]: e.target.value }); setSaved(false); } });
  return <form className="sb-form" onSubmit={e => { e.preventDefault(); if (!form.name.trim() || !form.country.trim() || !form.activity.trim()) return; update({ passport: form }); setSaved(true); }}>
    <h2 className="sb-h2">Mi Startup Passport</h2><p className="sb-note">Crea una ficha de ejemplo para esta pestaña. No se publica en el directorio.</p>
    <label className="sb-field">Nombre de la startup<input required maxLength={60} placeholder="Nombre de ejemplo" {...field('name')} /></label>
    <label className="sb-field">País<input required maxLength={45} placeholder="País de la startup" {...field('country')} /></label>
    <label className="sb-field">Actividad<textarea required maxLength={350} rows={3} placeholder="¿Qué hace la startup?" {...field('activity')} /></label>
    <button type="submit" className="sb-primary" disabled={!form.name.trim() || !form.country.trim() || !form.activity.trim()}>Guardar Passport</button><p role="status" className="text-mint">{saved ? 'Passport guardado en esta pestaña.' : ''}</p>
  </form>;
}