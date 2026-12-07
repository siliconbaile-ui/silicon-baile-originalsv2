import useChileNow from '@/hooks/use-chile-now';
import { fichaPrograma, programaEn } from '@/lib/radio-constantes';
import { useSilicon } from '@/lib/silicon-session';

export default function ProgramSchedule({ programas }) {
  const { open } = useSilicon();
  const now = useChileNow();
  const bloques = programas.filter(p => (now ? p.dias?.includes(now.dia) : p.dias?.length === 7)).toSorted((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
  const actual = now && programaEn(programas, now.minuto);
  if (!bloques.length) return <section className="sb-schedule"><h2>Parrilla de hoy</h2><p className="sb-empty">La parrilla de hoy todavía no tiene programas publicados.</p></section>;
  return <section className="sb-schedule"><h2>Parrilla de hoy · hora de Chile</h2>
    <div className="sb-schedule-grid" style={{ gridTemplateColumns: `repeat(${bloques.length}, minmax(0, 1fr))` }} aria-label="Parrilla publicada, hora de Santiago">
      {bloques.map(p => <button type="button" key={p.id} className={`sb-slot ${p.tono || 'sessions'} ${actual?.id === p.id ? 'is-now' : ''}`} aria-current={actual?.id === p.id ? 'time' : undefined} onClick={() => open(fichaPrograma(p))}><span>{p.hora_inicio}</span><strong>{p.nombre}</strong></button>)}
    </div>
  </section>;
}