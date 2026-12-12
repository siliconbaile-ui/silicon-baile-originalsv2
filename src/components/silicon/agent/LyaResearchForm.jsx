import { useId, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';

import { VERSION_INVESTIGACION_LYA } from '@/lib/lya-investigacion';

const MAX_CONSULTA = 300;
const MIN_CONSULTA = 12;

export default function LyaResearchForm({ iniciar }) {
  const id = useId();
  const [consulta, setConsulta] = useState('');
  const [aceptado, setAceptado] = useState(false);
  const intento = useRef(null);
  const tema = consulta.trim();

  function enviar(evento) {
    evento.preventDefault();
    if (!aceptado || tema.length < MIN_CONSULTA || iniciar.isPending) return;
    if (intento.current?.consulta !== tema) {
      intento.current = { consulta: tema, aceptado: true, version: VERSION_INVESTIGACION_LYA, solicitud_id: crypto.randomUUID() };
    }
    iniciar.mutate(intento.current, {
      onSuccess: () => {
        intento.current = null;
        setConsulta('');
        setAceptado(false);
      },
    });
  }

  return <form className="grid gap-3" onSubmit={enviar}>
    <label className="sb-field" htmlFor={id}>Tema público
      <textarea id={id} className="sb-input min-h-20" value={consulta} minLength={MIN_CONSULTA} maxLength={MAX_CONSULTA}
        placeholder="¿Qué convocatorias hay para startups de energía limpia en Chile?" required
        onChange={e => { setConsulta(e.target.value); setAceptado(false); iniciar.reset(); }} disabled={iniciar.isPending}
        aria-describedby={id + '-ayuda'} />
    </label>
    <p className="sb-note" id={id + '-ayuda'}>Escribe un tema usando información pública. La llamada, los adjuntos y tu memoria personal quedan fuera de la consulta.</p>
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={aceptado} disabled={iniciar.isPending} onChange={e => setAceptado(e.target.checked)} />
      <span>Autorizo buscar el tema en Wikimedia y Google News y leer una página pública con ElevenLabs.</span>
    </label>
    {iniciar.isError && <p role="alert" className="text-sm text-destructive">{iniciar.error?.message || 'No pudimos iniciar la investigación.'}</p>}
    <button type="submit" className="sb-primary justify-self-start" disabled={!aceptado || tema.length < MIN_CONSULTA || iniciar.isPending}>
      {iniciar.isPending ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Search aria-hidden="true" />}
      {iniciar.isPending ? 'Consultando fuentes…' : 'Iniciar investigación'}
    </button>
  </form>;
}
