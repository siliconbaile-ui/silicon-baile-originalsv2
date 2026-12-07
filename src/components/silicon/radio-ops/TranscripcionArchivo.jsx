import { useRouter } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { transcribirArchivo } from '@/lib/transcripcion.functions';
import { fechaCorta } from '@/lib/fechas';

export default function TranscripcionArchivo({ archivo }) {
  const router = useRouter();
  const send = useServerFn(transcribirArchivo);
  const mutation = useMutation({
    mutationFn: () => send({ data: { id: archivo.id } }),
    onSuccess: r => { toast.success(`Transcripción lista · ${r.segundos} s de audio.`); router.invalidate(); },
  });
  const denegado = archivo.derechos === 'denegado';
  return <div className="grid gap-2">
    {archivo.transcripcion && <details><summary className="cursor-pointer text-sm text-primary">Ver transcripción · {archivo.transcripcion_idioma || 'idioma detectado'} · {fechaCorta(archivo.transcrito_en)}</summary>
      <p className="mt-2 max-w-prose whitespace-pre-line text-sm leading-relaxed">{archivo.transcripcion}</p></details>}
    <button type="button" className="sb-btn justify-self-start text-sm" disabled={denegado || mutation.isPending} onClick={() => mutation.mutate()}>
      {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}{mutation.isPending ? 'Transcribiendo con Scribe…' : archivo.transcripcion ? 'Volver a transcribir' : 'Transcribir con ElevenLabs'}
    </button>
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
  </div>;
}