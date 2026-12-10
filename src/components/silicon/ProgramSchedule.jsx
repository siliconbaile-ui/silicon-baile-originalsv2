import useChileNow from '@/hooks/use-chile-now';
import { fichaPrograma } from '@/lib/radio-constantes';
import { useSilicon } from '@/lib/silicon-session';

const diaLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit' });
const horaLocal = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

export default function ProgramSchedule({ programas, slots }) {
  const { open } = useSilicon();
  const now = useChileNow();
  const hoy = now && diaLocal.format(now.instante);
  const utc = now && new Date(now.instante).toISOString();
  const bloques = hoy ? slots.filter(s => diaLocal.format(Date.parse(s.startsAt)) <= hoy
    && hoy <= diaLocal.format(Date.parse(s.endsAt) - 1)) : [];
  const actual = utc && bloques.find(s => s.startsAt <= utc && utc < s.endsAt);
  return <section className="sb-schedule">
    <h2>Parrilla de hoy · hora de Chile</h2>
    {!bloques.length ? <p className="sb-empty">{now ? 'La parrilla de hoy todavía no tiene programas publicados.' : 'Cargando horarios…'}</p>
      : <div className="sb-schedule-grid" style={{ gridTemplateColumns: `repeat(${bloques.length}, minmax(0, 1fr))` }} aria-label="Parrilla publicada, hora de Santiago">
        {bloques.map(slot => {
          const p = programas.find(item => item.id === slot.programId);
          const vigente = actual?.slotId === slot.slotId;
          return <button key={slot.slotId} type="button" disabled={!p}
            className={['sb-slot', p?.tono || 'sessions', vigente && 'is-now'].filter(Boolean).join(' ')}
            aria-current={vigente ? 'time' : undefined} onClick={() => open(fichaPrograma(p))}>
            <span><time dateTime={slot.startsAt}>{horaLocal.format(Date.parse(slot.startsAt))}</time></span><strong>{slot.title}</strong>
          </button>;
        })}
      </div>}
  </section>;
}
