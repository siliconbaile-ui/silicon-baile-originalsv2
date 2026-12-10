import { useEffect, useState } from 'react';
import { ahoraChile } from '@/lib/radio-constantes';

// Current day and minute of the week in Chile. Null until mounted, so server and first client render match.
export default function useChileNow() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const tick = () => { const instante = Date.now(); setNow({ ...ahoraChile(new Date(instante)), instante }); };
    tick();
    const timer = setInterval(tick, 30000);
    return () => clearInterval(timer);
  }, []);
  return now;
}