import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2, Mic } from 'lucide-react';
import { toast } from 'sonner';
import { guardarLocutor } from '@/lib/locutor.functions';
import { MODELOS_LOCUTOR } from '@/lib/elevenlabs-constantes';

export default function LocutorForm({ locutor, voces, locuciones }) {
  const router = useRouter();
  const send = useServerFn(guardarLocutor);
  const [form, setForm] = useState({ activo: locutor?.activo ?? false, voice_id: locutor?.voice_id || voces[0]?.id || '', modelo: locutor?.modelo || MODELOS_LOCUTOR[0][0] });
  const mutation = useMutation({
    mutationFn: () => send({ data: { ...form, voz_nombre: voces.find(v => v.id === form.voice_id)?.nombre ?? '' } }),
    onSuccess: () => { toast.success(form.activo ? 'Locutor activo en el reproductor.' : 'Locutor apagado.'); router.invalidate(); },
  });
  return <form className="sb-form sb-surface content-start p-4" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
    <h2 className="sb-h3 flex items-center gap-2"><Mic className="h-5 w-5 text-primary" />Locutor de la emisión</h2>
    <p className="sb-note">Antes de cada pista del catálogo, el reproductor presenta el programa que está al aire en la parrilla de Chile y la pista que viene. Cada locución distinta se genera una vez y se reutiliza. {locuciones} en caché.</p>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.activo} onChange={e => setForm({ ...form, activo: e.target.checked })} />Locuciones activas para los oyentes</label>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="sb-field">Voz<select value={form.voice_id} onChange={e => setForm({ ...form, voice_id: e.target.value })}>{voces.map(v => <option key={v.id} value={v.id}>{v.nombre}{v.detalle ? ` · ${v.detalle}` : ''}</option>)}</select></label>
      <label className="sb-field">Modelo<select value={form.modelo} onChange={e => setForm({ ...form, modelo: e.target.value })}>{MODELOS_LOCUTOR.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}</select></label>
    </div>
    {locutor?.actualizado_por && <p className="sb-note">Último cambio: {locutor.actualizado_por}</p>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    <button type="submit" className="sb-primary justify-self-start" disabled={mutation.isPending || !form.voice_id}>{mutation.isPending && <Loader2 className="animate-spin" />}Guardar locutor</button>
  </form>;
}