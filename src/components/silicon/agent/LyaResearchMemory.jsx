import { useId, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { BookHeart, Loader2 } from 'lucide-react';

export default function LyaResearchMemory({ investigacion, memoria, guardar, cerrar }) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [aceptado, setAceptado] = useState(false);
  if (investigacion.guardada) return <p className="sb-chip justify-self-start" role="status"><BookHeart aria-hidden="true" />Aprendizaje guardado en tu memoria personal</p>;
  if (memoria.isPending) return <p className="sb-note" role="status">Consultando el permiso de tu memoria personal…</p>;
  if (memoria.isError) return <button className="sb-small-btn justify-self-start" type="button" onClick={() => memoria.refetch()}>Reintentar consulta de memoria</button>;
  if (!memoria.data?.permitida) return <p className="sb-note">Para guardar un aprendizaje, <Link onClick={cerrar} to="/agent-connect/permisos" className="text-primary underline underline-offset-2">activa tu memoria personal</Link>.</p>;
  if (!memoria.data.grafoDisponible) return <p className="sb-note" role="status">La memoria personal está temporalmente sin conexión.</p>;

  const error = guardar.isError && guardar.variables?.id === investigacion.id;
  return <form className="grid gap-2 rounded-md border p-3" onSubmit={event => {
    event.preventDefault();
    if (aceptado && texto.trim().length >= 8 && !guardar.isPending) {
      guardar.mutate({ id: investigacion.id, texto: texto.trim(), aceptado: true });
    }
  }}>
    <label className="sb-field" htmlFor={id}>¿Qué quieres que Lya recuerde?
      <textarea id={id} className="sb-input min-h-16" value={texto} maxLength={500}
        placeholder="Escribe un aprendizaje en tus propias palabras" disabled={guardar.isPending}
        onChange={e => { setTexto(e.target.value); guardar.reset(); }} required />
    </label>
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={aceptado} disabled={guardar.isPending} onChange={e => setAceptado(e.target.checked)} />
      <span>Guardar este texto como recuerdo privado para futuras llamadas.</span>
    </label>
    {error && <p role="alert" className="text-sm text-destructive">{guardar.error?.message || 'No pudimos guardar el aprendizaje.'}</p>}
    <button type="submit" className="sb-small-btn justify-self-start" disabled={!aceptado || texto.trim().length < 8 || guardar.isPending}>
      {guardar.isPending ? <Loader2 aria-hidden="true" className="animate-spin" /> : <BookHeart aria-hidden="true" />}
      {guardar.isPending ? 'Guardando…' : 'Guardar aprendizaje'}
    </button>
  </form>;
}
