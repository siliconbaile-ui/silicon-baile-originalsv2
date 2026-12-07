import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Bot, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { guardarAgente } from '@/lib/agente.functions';

export default function AgenteForm({ agente, voces }) {
  const router = useRouter();
  const send = useServerFn(guardarAgente);
  const [form, setForm] = useState({ activo: agente?.activo ?? false, voice_id: agente?.voice_id || voces[0]?.id || '' });
  const mutation = useMutation({
    mutationFn: () => send({ data: { ...form, voz_nombre: voces.find(v => v.id === form.voice_id)?.nombre ?? '' } }),
    onSuccess: () => { toast.success(form.activo ? 'Orbital está disponible en Agent Connect.' : 'Agente guardado y apagado.'); router.invalidate(); },
  });
  return <form className="sb-form sb-surface content-start p-4" onSubmit={e => { e.preventDefault(); mutation.mutate(); }}>
    <h2 className="sb-h3 flex items-center gap-2"><Bot className="h-5 w-5 text-primary" />Agente de voz · Agent Connect</h2>
    <p className="sb-note">ElevenAgents conversa en tiempo real con miembros con sesión iniciada. Al llamar recibe la parrilla al aire, el directorio aprobado y el catálogo. Llamadas de hasta 10 minutos, dentro del tope mensual.</p>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.activo} onChange={e => setForm({ ...form, activo: e.target.checked })} />Agente disponible para miembros</label>
    <label className="sb-field">Voz<select value={form.voice_id} onChange={e => setForm({ ...form, voice_id: e.target.value })}>{voces.map(v => <option key={v.id} value={v.id}>{v.nombre}{v.detalle ? ` · ${v.detalle}` : ''}</option>)}</select></label>
    {agente?.agent_id && <p className="break-all font-mono text-[11px] text-muted-foreground">Agente ElevenLabs {agente.agent_id}{agente.actualizado_por ? ` · ${agente.actualizado_por}` : ''}</p>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    <button type="submit" className="sb-primary justify-self-start" disabled={mutation.isPending || !form.voice_id}>{mutation.isPending && <Loader2 className="animate-spin" />}{agente?.agent_id ? 'Guardar agente' : 'Crear agente en ElevenLabs'}</button>
  </form>;
}