import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { savePrograma } from '@/lib/radio-programas.functions';
import { DIA_KEYS, MODALIDADES, PROGRAMA_ESTADOS, TONOS } from '@/lib/radio-constantes';
import DiasPicker from '@/components/silicon/radio-ops/DiasPicker';
import ArchivosPicker from '@/components/silicon/radio-ops/ArchivosPicker';

const vacio = { nombre: '', descripcion: '', conduccion: '', dias: DIA_KEYS, hora_inicio: '09:00', hora_fin: '12:00', tono: 'sessions', modalidad: 'editorial', archivos: [], estado: 'borrador' };
const desde = p => ({ ...Object.fromEntries(Object.keys(vacio).map(k => [k, p[k] ?? vacio[k]])), hora_fin: p.hora_fin === '24:00' ? '00:00' : p.hora_fin });

export default function ProgramaForm({ programa, archivos, onDone }) {
  const router = useRouter();
  const [form, setForm] = useState(() => (programa ? desde(programa) : vacio));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  const opciones = list => list.map(([k, l]) => <option key={k} value={k}>{l}</option>);
  const submit = async e => {
    e.preventDefault(); setSaving(true); setError('');
    try { await savePrograma({ data: { ...form, id: programa?.id } }); toast.success(programa ? 'Programa actualizado' : 'Programa creado'); await router.invalidate(); onDone(); }
    catch (err) { setError(err.message || 'No se pudo guardar el programa.'); } finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="sb-ctl-editor gap-3 p-4">
    <h2 className="sb-ctl-label">{programa ? `Editar · ${programa.nombre}` : 'Nuevo programa'}</h2>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="sb-field">Nombre<input required maxLength={80} {...field('nombre')} /></label>
      <label className="sb-field">Conducción<input maxLength={80} placeholder="Opcional" {...field('conduccion')} /></label>
    </div>
    <label className="sb-field">Descripción<textarea rows={2} maxLength={400} {...field('descripcion')} /></label>
    <DiasPicker value={form.dias} onChange={dias => setForm({ ...form, dias })} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <label className="sb-field">Inicio (Chile)<input type="time" required {...field('hora_inicio')} /></label>
      <label className="sb-field">Término (Chile)<input type="time" required {...field('hora_fin')} /></label>
      <label className="sb-field">Tono<select {...field('tono')}>{opciones(TONOS)}</select></label>
      <label className="sb-field">Modalidad<select {...field('modalidad')}>{opciones(MODALIDADES)}</select></label>
      <label className="sb-field">Estado<select {...field('estado')}>{opciones(PROGRAMA_ESTADOS)}</select></label>
    </div>
    <ArchivosPicker opciones={archivos} value={form.archivos} onChange={lista => setForm({ ...form, archivos: lista })} />
    <p className="text-xs text-muted-foreground">Un término anterior al inicio cruza la medianoche, por ejemplo de 21:00 a 00:00. Solo los programas publicados aparecen en la parrilla pública.</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex justify-end gap-2">
      <button type="button" className="sb-btn text-sm" onClick={onDone}>Cancelar</button>
      <button type="submit" className="sb-primary text-sm" disabled={saving || !form.nombre.trim() || !form.dias.length}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Guardar</button>
    </div>
  </form>;
}