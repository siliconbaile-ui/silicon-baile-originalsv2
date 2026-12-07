import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { addBitacora } from '@/lib/bitacora.functions';
import { PROCEDENCIAS_MANUALES, TIPOS } from '@/lib/bitacora-tipos';

const empty = { tipo: 'decision', procedencia: 'instruccion_diego', titulo: '', detalle: '', referencia: '', siguiente_accion: '' };
export default function BitacoraForm() {
  const router = useRouter();
  const add = useServerFn(addBitacora);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  if (!open) return <button type="button" className="sb-btn justify-self-start text-sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Registrar decisión, hito o corrección</button>;
  const submit = async e => {
    e.preventDefault(); setSaving(true); setError('');
    try { await add({ data: form }); toast.success('Registrado en la bitácora'); setForm(empty); setOpen(false); await router.invalidate(); }
    catch { setError('No se pudo registrar. Revisa los campos e inténtalo de nuevo.'); } finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="sb-ctl-editor gap-3 p-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="sb-field">Tipo<select {...field('tipo')}>{TIPOS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="sb-field">Procedencia<select {...field('procedencia')}>{PROCEDENCIAS_MANUALES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
    </div>
    <label className="sb-field">Título<input required maxLength={140} {...field('titulo')} /></label>
    <label className="sb-field">Detalle y motivo<textarea rows={3} maxLength={2000} placeholder="Qué se decidió, por qué y qué alternativas se descartaron" {...field('detalle')} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="sb-field">Referencia<input maxLength={60} placeholder="SB-001, STA-01…" {...field('referencia')} /></label>
      <label className="sb-field">Próximo paso<input maxLength={300} {...field('siguiente_accion')} /></label>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex justify-end gap-2">
      <button type="button" className="sb-btn text-sm" onClick={() => setOpen(false)}>Cancelar</button>
      <button type="submit" className="sb-primary text-sm" disabled={saving || !form.titulo.trim()}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Registrar</button>
    </div>
  </form>;
}