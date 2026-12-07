import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { registrarEvento } from '@/lib/radio-eventos.functions';
import { EVENTO_LABEL, SEVERIDADES } from '@/lib/radio-constantes';

const vacio = { tipo: 'contingencia', severidad: 'aviso', titulo: '', detalle: '' };
export default function EventoForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(vacio);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  if (!open) return <button type="button" className="sb-btn justify-self-start text-sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Registrar emisión, mantenimiento o contingencia</button>;
  const submit = async e => {
    e.preventDefault(); setSaving(true); setError('');
    try { await registrarEvento({ data: form }); toast.success('Evento registrado'); setForm(vacio); setOpen(false); await router.invalidate(); }
    catch (err) { setError(err.message || 'No se pudo registrar.'); } finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="sb-ctl-editor gap-3 p-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="sb-field">Tipo<select {...field('tipo')}>{['contingencia', 'emision', 'mantenimiento'].map(k => <option key={k} value={k}>{EVENTO_LABEL[k]}</option>)}</select></label>
      <label className="sb-field">Severidad<select {...field('severidad')}>{SEVERIDADES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    </div>
    <label className="sb-field">Título<input required maxLength={140} {...field('titulo')} /></label>
    <label className="sb-field">Detalle<textarea rows={3} maxLength={1000} placeholder="Qué ocurrió, a qué hora y qué se vio afectado" {...field('detalle')} /></label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex justify-end gap-2">
      <button type="button" className="sb-btn text-sm" onClick={() => setOpen(false)}>Cancelar</button>
      <button type="submit" className="sb-primary text-sm" disabled={saving || !form.titulo.trim()}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Registrar</button>
    </div>
  </form>;
}