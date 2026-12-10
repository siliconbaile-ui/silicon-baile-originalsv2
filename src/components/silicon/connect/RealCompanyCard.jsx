import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ExternalLink, Link as Chain, Play } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import ConnectRequestForm from '@/components/silicon/connect/ConnectRequestForm';

export default function RealCompanyCard({ ficha: f, red, capitulo }) {
  const [abierto, setAbierto] = useState(false);
  const { reproducir } = useAudio();
  const datos = red.query.data;
  const propia = datos?.ficha?.id === f.id;
  const relacion = datos?.conexiones.find(c => c.otra.ficha_id === f.id && ['pendiente', 'aceptada'].includes(c.estado));
  return <li className="sb-surface grid gap-3 p-4">
    <div>
      <h3 className="sb-h3">{f.nombre}</h3>
      <p className="sb-note">{[f.pais, f.sector, f.etapa].filter(Boolean).join(' · ')}</p>
      <p className="mt-2 text-sm leading-relaxed">{f.actividad}</p>
      {f.busca && <p className="mt-2 text-sm"><span className="text-muted-foreground">Busca:</span> {f.busca}</p>}
    </div>
    <div className="flex flex-wrap gap-2">
      {propia ? <span className="sb-chip">Tu startup</span>
        : relacion ? <Link className="sb-small-btn" to={relacion.estado === 'aceptada' ? '/mis-conexiones' : '/solicitudes'}><Chain />{relacion.estado === 'aceptada' ? 'Conectadas' : 'Solicitud pendiente'}</Link>
        : <button type="button" className="sb-small-btn" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}><Chain />Solicitar conexión</button>}
      {capitulo && <button type="button" className="sb-small-btn" onClick={() => reproducir([capitulo.archivo])}><Play />{capitulo.titulo}</button>}
      {capitulo?.detalleDisponible && <Link className="sb-small-btn" to="/episodios/$slug" params={{ slug: capitulo.id }}>Ver episodio</Link>}
      {f.sitio_web && <a className="sb-small-btn" href={f.sitio_web} target="_blank" rel="noopener noreferrer"><ExternalLink />Sitio web</a>}
    </div>
    {abierto && !propia && !relacion && <ConnectRequestForm ficha={f} red={red} onDone={() => setAbierto(false)} />}
  </li>;
}