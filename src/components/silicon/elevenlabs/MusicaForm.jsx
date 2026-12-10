import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, Music } from 'lucide-react';
import { toast } from 'sonner';
import { generarMusica } from '@/lib/elevenlabs.functions';
import ElevenLabsCredit from '@/components/silicon/elevenlabs/ElevenLabsCredit';

export default function MusicaForm() {
  const router = useRouter();
  const send = useServerFn(generarMusica);
  const [form, setForm] = useState({ titulo: '', prompt: '', segundos: 60, instrumental: true });
  const mutation = useMutation({
    mutationFn: () => send({ data: { ...form, segundos: Number(form.segundos) } }),
    onSuccess: r => { toast.success(r.autorizado ? 'Pista creada y autorizada. Ya está en Archivos.' : 'Pista creada. Revisa sus derechos en Archivos.'); setForm({ ...form, titulo: '', prompt: '' }); router.invalidate(); },
  });
  return <form className="sb-form sb-surface content-start p-4" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="sb-h3">Pista original</h2><ElevenLabsCredit compact label="ElevenMusic" />
    </div>
    <p className="sb-note">Cortinas, separadores y fondos para los bloques de la radio y los capítulos. Se guarda como original en Archivos.</p>
    <label className="sb-field">Título<input required minLength={2} maxLength={120} value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} /></label>
    <label className="sb-field">Descripción musical<textarea required minLength={10} maxLength={2000} rows={3} placeholder="Deep house cálido, 118 BPM, bajo redondo, para la apertura de Founders Hour" value={form.prompt} onChange={e => setForm({ ...form, prompt: e.target.value })} /></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="sb-field">Duración (segundos)<input type="number" min={10} max={300} required value={form.segundos} onChange={e => setForm({ ...form, segundos: e.target.value })} /></label>
      <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" checked={form.instrumental} onChange={e => setForm({ ...form, instrumental: e.target.checked })} />Solo instrumental</label>
    </div>
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    <button type="submit" className="sb-primary justify-self-start" disabled={mutation.isPending}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <Music />}{mutation.isPending ? 'Componiendo… puede tardar un minuto' : 'Generar pista'}</button>
  </form>;
}