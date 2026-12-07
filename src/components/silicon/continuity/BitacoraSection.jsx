import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Loader2 } from 'lucide-react';
import { listBitacora } from '@/lib/bitacora.functions';
import BitacoraDay from '@/components/silicon/continuity/BitacoraDay';
import BitacoraForm from '@/components/silicon/continuity/BitacoraForm';

export default function BitacoraSection({ initial }) {
  const more = useServerFn(listBitacora);
  const [page, setPage] = useState(initial);
  const [loading, setLoading] = useState(false);
  const loadMore = async () => {
    setLoading(true);
    try { const next = await more({ data: { cursor: page.next_cursor } }); setPage(prev => ({ ...next, items: [...prev.items, ...next.items] })); }
    finally { setLoading(false); }
  };
  const days = page.items.reduce((acc, item) => {
    const last = acc.at(-1);
    if (last?.fecha === item.fecha) last.items.push(item); else acc.push({ fecha: item.fecha, items: [item] });
    return acc;
  }, []);
  return <div className="grid gap-6">
    <BitacoraForm />
    {days.length ? days.map(day => <BitacoraDay key={day.fecha} {...day} />) : <p className="sb-empty">Todavía no hay registros en la bitácora.</p>}
    {page.has_more && <button type="button" className="sb-btn justify-self-center text-sm" onClick={loadMore} disabled={loading}>{loading && <Loader2 className="h-4 w-4 animate-spin" />}Ver días anteriores</button>}
  </div>;
}