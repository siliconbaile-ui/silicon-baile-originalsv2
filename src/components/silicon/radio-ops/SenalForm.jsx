import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { saveSenal } from '@/lib/radio-senal.functions';

const EJEMPLOS = { azuracast: ['https://radio.ejemplo.cl/listen/siliconbaile/radio.mp3', 'https://radio.ejemplo.cl/api/nowplaying/siliconbaile'], icecast: ['https://stream.ejemplo.cl/siliconbaile', 'https://stream.ejemplo.cl/status-json.xsl'] };

export default function SenalForm({ senal }) {
  const router = useRouter();
  const [form, setForm] = useState({ proveedor: senal?.proveedor ?? 'azuracast', nombre: senal?.nombre ?? 'Orbital Radio', url_stream: senal?.url_stream ?? '', url_estado: senal?.url_estado ?? '', publica: Boolean(senal?.publica) });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  const submit = async e => {
    e.preventDefault(); setSaving(true); setError('');
    try { await saveSenal({ data: form }); toast.success('Configuración guardada. Verifica la señal antes de ofrecerla.'); await router.invalidate(); }
    catch (err) { setError(err.message?.includes('https') ? 'Las URL deben empezar con https://' : err.message || 'No se pudo guardar.'); } finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="sb-ctl-editor content-start gap-3 p-4">
    <h2 className="sb-ctl-label">Adaptador de señal</h2>
    <label className="sb-field">Proveedor<select {...field('proveedor')}><option value="azuracast">AzuraCast (Liquidsoap + Icecast)</option><option value="icecast">Icecast directo</option></select></label>
    <label className="sb-field">Nombre público<input maxLength={80} {...field('nombre')} /></label>
    <label className="sb-field">URL de escucha (https)<input type="url" maxLength={300} placeholder={EJEMPLOS[form.proveedor][0]} {...field('url_stream')} /></label>
    <label className="sb-field">API de estado (https)<input type="url" maxLength={300} placeholder={EJEMPLOS[form.proveedor][1]} {...field('url_estado')} /></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.publica} onChange={e => setForm({ ...form, publica: e.target.checked })} />Ofrecer a los oyentes cuando esté verificada</label>
    <p className="text-xs text-muted-foreground">Solo se leen endpoints públicos de escucha y estado; no hay claves en el navegador. Si más adelante AzuraCast requiere una clave, se guardará como secreto del servidor.</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <button type="submit" className="sb-primary justify-self-end text-sm" disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Guardar configuración</button>
  </form>;
}