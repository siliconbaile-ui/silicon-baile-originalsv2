import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Loader2 } from 'lucide-react';
import { ETAPAS, saveMyPassport } from '@/lib/passport.functions';
import PassportIA from '@/components/silicon/passport/PassportIA';

const empty = { nombre: '', pais: '', sector: '', etapa: '', actividad: '', busca: '', sitio_web: '', visibilidad: 'privado' };
export default function PassportForm({ passport, onSaved }) {
  const save = useServerFn(saveMyPassport);
  const [form, setForm] = useState(() => ({ ...empty, ...Object.fromEntries(Object.keys(empty).map(k => [k, passport?.[k] ?? empty[k]])) }));
  const [status, setStatus] = useState({ saving: false, message: '', error: '' });
  const field = key => ({ value: form[key], onChange: e => { setForm({ ...form, [key]: e.target.value }); setStatus({ saving: false, message: '', error: '' }); } });
  const valid = form.nombre.trim() && form.pais.trim() && form.actividad.trim();
  const submit = async e => {
    e.preventDefault(); setStatus({ saving: true, message: '', error: '' });
    try {
      await save({ data: { ...form, etapa: form.etapa || undefined } });
      setStatus({ saving: false, message: 'Passport guardado. Solo tú y la administración pueden verlo.', error: '' });
      onSaved();
    } catch (err) { setStatus({ saving: false, message: '', error: err.message?.includes('url') ? 'Revisa el sitio web: debe empezar con https://' : 'No se pudo guardar. Inténtalo de nuevo.' }); }
  };
  const aplicarBorrador = b => { setForm(f => ({ ...f, ...Object.fromEntries(Object.entries(b).filter(([k, v]) => k in empty && v)) })); setStatus({ saving: false, message: '', error: '' }); };
  return <form className="sb-form" onSubmit={submit}>
    <h2 className="sb-h2">Mi Startup Passport</h2>
    <p className="sb-note">{passport ? 'Tu ficha guardada. Los cambios se aplican al guardar.' : 'Crea la ficha de tu startup. Es privada hasta que pidas revisión para el directorio.'}</p>
    <PassportIA sitioInicial={form.sitio_web} onBorrador={aplicarBorrador} />
    <label className="sb-field">Nombre de la startup<input required maxLength={60} {...field('nombre')} /></label>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="sb-field">País<input required maxLength={45} {...field('pais')} /></label>
      <label className="sb-field">Sector<input maxLength={45} placeholder="IA, Fintech…" {...field('sector')} /></label>
      <label className="sb-field">Etapa<select {...field('etapa')}><option value="">Sin indicar</option>{ETAPAS.map(e => <option key={e}>{e}</option>)}</select></label>
    </div>
    <label className="sb-field">Actividad<textarea required maxLength={350} rows={3} placeholder="¿Qué hace la startup?" {...field('actividad')} /></label>
    <label className="sb-field">Qué busca<input maxLength={120} placeholder="Clientes, alianzas, pilotos…" {...field('busca')} /></label>
    <label className="sb-field">Sitio web<input type="url" maxLength={200} placeholder="https://" {...field('sitio_web')} /></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.visibilidad === 'revision_directorio'} onChange={e => field('visibilidad').onChange({ target: { value: e.target.checked ? 'revision_directorio' : 'privado' } })} />Solicitar revisión para aparecer en el directorio</label>
    <button type="submit" className="sb-primary" disabled={!valid || status.saving}>{status.saving && <Loader2 className="h-4 w-4 animate-spin" />}Guardar Passport</button>
    <p role="status" className={status.error ? 'text-destructive' : 'text-mint'}>{status.error || status.message}</p>
  </form>;
}