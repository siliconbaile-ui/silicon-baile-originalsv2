import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AudioLines, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { generarVozCapitulo } from '@/lib/elevenlabs.functions';
import { MODELOS_VOZ } from '@/lib/elevenlabs-constantes';
import ElevenLabsCredit from '@/components/silicon/elevenlabs/ElevenLabsCredit';

export default function VozGenerator({ capitulo, voces, guionGuardado }) {
  const router = useRouter();
  const send = useServerFn(generarVozCapitulo);
  const [voz, setVoz] = useState(voces[0]?.id ?? '');
  const [modelo, setModelo] = useState(MODELOS_VOZ[0].id);
  const mutation = useMutation({
    mutationFn: () => send({ data: { id: capitulo.id, revision: capitulo.updated_date, voice_id: voz, voz_nombre: voces.find(v => v.id === voz)?.nombre ?? '', model_id: modelo } }),
    onSuccess: r => {
      if (r.asignado) toast.success('Voz validada y asignada a esta versión.');
      else if (r.autorizado) toast.info('Voz guardada en Archivos. El capítulo cambió durante la generación.');
      else toast.info('Voz guardada en Archivos. Revisa sus derechos antes de asignarla.');
      router.invalidate();
    },
  });
  if (!voces.length) return null;
  return <fieldset className="grid gap-2 rounded-lg border border-border p-3">
    <legend className="px-1 text-sm text-primary">Voz desde el guion guardado</legend>
    <div><ElevenLabsCredit compact label="ElevenCreative" /></div>
    <div className="grid gap-3 md:grid-cols-2">
      <label className="sb-field">Voz<select value={voz} onChange={e => setVoz(e.target.value)}>{voces.map(v => <option key={v.id} value={v.id}>{v.nombre}{v.detalle ? ` · ${v.detalle}` : ''}</option>)}</select></label>
      <label className="sb-field">Modelo<select value={modelo} onChange={e => setModelo(e.target.value)}>{MODELOS_VOZ.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>
    </div>
    {!guionGuardado && <p className="text-sm text-amber">Guarda el guion antes de generar la voz.</p>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    <button type="button" className="sb-small-btn justify-self-start" disabled={mutation.isPending || !guionGuardado || !voz} onClick={() => mutation.mutate()}>{mutation.isPending ? <Loader2 className="animate-spin" /> : <AudioLines />}{mutation.isPending ? 'Generando voz…' : 'Generar voz del guion'}</button>
  </fieldset>;
}