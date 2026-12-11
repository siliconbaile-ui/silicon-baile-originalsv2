import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useAuth } from '@/lib/AuthContext';
import { Headphones } from 'lucide-react';
import { buscarMuestraMarcela } from '@/lib/agente.functions';

export default function MarcelaPreview() {
  const [abierto, setAbierto] = useState(false);
  const { user } = useAuth();
  const buscar = useServerFn(buscarMuestraMarcela);
  const consulta = useQuery({ queryKey: ['lya-voz-marcela', user?.id], queryFn: () => buscar(), enabled: abierto, staleTime: 300_000, retry: false });
  return <details className="sb-room-voice-notice" onToggle={e => setAbierto(e.currentTarget.open)}>
    <summary>Probar voz chilena · Marcela</summary>
    {consulta.isPending ? <p className="sb-note" role="status">Buscando la muestra en ElevenLabs…</p>
      : consulta.isError || consulta.data?.estado === 'sin_clave' ? <p className="sb-note">La muestra no está disponible ahora.</p>
        : consulta.data.muestras.length === 0 ? <p className="sb-note">ElevenLabs no devolvió una muestra de Marcela identificada como voz chilena.</p>
          : <ul className="grid gap-1 pb-3">{consulta.data.muestras.map(v => <li key={v.id}>
            <a className="sb-small-btn" href={v.muestra} target="_blank" rel="noreferrer"><Headphones aria-hidden="true" />Escuchar muestra de {v.nombre}</a>
          </li>)}</ul>}
  </details>;
}
