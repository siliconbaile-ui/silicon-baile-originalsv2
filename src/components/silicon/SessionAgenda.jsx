import { ChevronRight } from 'lucide-react';
import { sessions } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
export default function SessionAgenda() {
  const { open } = useSilicon();
  return <div>{sessions.map(([title, day, format]) => <button key={title} type="button" className="sb-agenda-link" onClick={() => open({ title, description: 'Sesión de ejemplo, sin convocatoria ni reserva real.', items: [`Día de referencia: ${day}.`, `Formato: ${format}.`, 'Participación moderada. Micrófono, grabación y emisión desactivados.'] })}><span><strong>{title}</strong><small>{day} · Formato: {format}</small></span><ChevronRight size={17} aria-hidden="true" /></button>)}</div>;
}