import { Play } from 'lucide-react';
import Md from '@/components/silicon/continuity/Md';
import { useAudio } from '@/lib/audio-engine';
import { estadoCapitulo } from '@/lib/podcast-estados';
import RevisionForm from '@/components/silicon/podcast/RevisionForm';

export default function CapituloCard({ capitulo: c, onChange }) {
  const { reproducir } = useAudio();
  return <article className="sb-surface grid gap-2 p-4">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="sb-h3">{c.titulo}</h3><span className="sb-chip">{estadoCapitulo(c.estado)}</span></div>
    <p className="text-sm text-muted-foreground">{c.objetivo}</p>
    {c.version > 0 && <p className="sb-note">Versión {c.version}</p>}
    {c.archivo && <button type="button" className="sb-small-btn justify-self-start" onClick={() => reproducir([{ ...c.archivo, revision: true }])}><Play />Escuchar la versión</button>}
    {c.archivo?.transcripcion && <details><summary className="cursor-pointer text-sm text-primary">Leer la transcripción del audio</summary><p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{c.archivo.transcripcion}</p></details>}
    {c.guion && <details><summary className="cursor-pointer text-sm text-primary">Ver guion</summary><Md className="mt-2 text-sm">{c.guion}</Md></details>}
    {c.notas_produccion && <p className="text-sm"><span className="text-muted-foreground">Producción:</span> {c.notas_produccion}</p>}
    {c.estado === 'cambios_pedidos' && c.comentario_titular && <p className="text-sm"><span className="text-muted-foreground">Tus cambios:</span> {c.comentario_titular}</p>}
    {c.estado === 'en_revision' && <RevisionForm key={c.updated_date} capitulo={c} onDone={onChange} />}
  </article>;
}