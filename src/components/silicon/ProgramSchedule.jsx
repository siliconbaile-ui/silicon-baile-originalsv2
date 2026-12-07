import { schedule } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function ProgramSchedule() {
  const { open } = useSilicon();
  return <section className="sb-schedule"><h2>Parrilla del día (concepto)</h2><div className="sb-schedule-grid" aria-label="Parrilla de ejemplo, hora de Santiago">{schedule.map(([time, name, text, style], i) => <button type="button" key={name} className={`sb-slot ${style}`} onClick={() => open({ title: name, description: text, items: [`${time} a ${schedule[(i + 1) % schedule.length][0]} · America/Santiago`, 'Bloque editorial propuesto. No confirma una transmisión ni una reserva.'] })}><span>{time}</span><strong>{name}</strong></button>)}</div></section>;
}