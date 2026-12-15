import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { crearBrief } from '@/lib/podcast.functions';

const vacio = { titulo: '', objetivo: '', audiencia: '', mensajes: '', fuentes: '' };

export default function BriefForm({ startup, onCreated }) {
  const send = useServerFn(crearBrief);
  const [form, setForm] = useState(vacio);
  const [detalle, avanzar] = useState(false);
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  const mutation = useMutation({ mutationFn: () => send({ data: form }), onSuccess: () => { toast.success('Brief enviado a producción.'); setForm(vacio); avanzar(false); onCreated(); } });
  return <form className="sb-form sb-surface content-start p-4" onSubmit={e => {
    e.preventDefault();
    if (!detalle) avanzar(true);
    else if(!mutation.isPending && e.nativeEvent.submitter?.name==='enviar') mutation.mutate();
  }}>
    <p className="sb-eyebrow">{startup}</p>
    <h2 aria-live="polite" className="sb-h3">{detalle?'2 de 2 · Mensajes y fuentes':'1 de 2 · Tu idea'}</h2>
    {!detalle ? <>
    <label className="sb-field">Título del capítulo<input required minLength={3} maxLength={120} {...field('titulo')} /></label>
    <label className="sb-field">Qué quieres contar<textarea required minLength={10} maxLength={800} rows={3} placeholder="Objetivo del capítulo (~25 min)" {...field('objetivo')} /></label>
    <label className="sb-field">Para quién<input maxLength={300} placeholder="Clientes, inversión, talento…" {...field('audiencia')} /></label>
    <button type="submit" className="sb-primary justify-self-start">Continuar</button>
    </> : <>
    <p className="sb-note">{form.titulo} · {form.audiencia || 'Público general'}</p>
    <label className="sb-field">Mensajes clave<textarea maxLength={1500} rows={3} {...field('mensajes')} /></label>
    <label className="sb-field">Fuentes y materiales<textarea maxLength={1500} rows={2} placeholder="Enlaces, datos o personas que pueden hablar" {...field('fuentes')} /></label>
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    <div className="flex gap-2 flex-wrap">
      <button type="button" className="sb-btn" disabled={mutation.isPending} onClick={()=>avanzar(false)}>Editar idea</button>
      <button type="submit" name="enviar" className="sb-primary" disabled={mutation.isPending}>{mutation.isPending && <Loader2 className="animate-spin" />}Enviar brief</button>
    </div>
    </>}
  </form>;
}
