import Artwork from '@/components/silicon/Artwork';
import useChileNow from '@/hooks/use-chile-now';
import { fichaPrograma } from '@/lib/radio-constantes';
import { useSilicon } from '@/lib/silicon-session';

export default function RadioPrograms({ programas, slots }) {
  const { open } = useSilicon();
  const now = useChileNow();
  const utc = now && new Date(now.instante).toISOString();
  const actual = utc && slots.find(s => s.startsAt <= utc && utc < s.endsAt);
  const siguiente = utc && slots.find(s => utc < s.startsAt);
  const programa = s => s && programas.find(p => p.id === s.programId);
  const tarjetas = [[programa(actual), 'Ahora según la parrilla', 'agro'], [programa(siguiente), 'A continuación', 'latam']];
  return <div className="sb-programs">{tarjetas.map(([p, etiqueta, arte], i) => <button key={etiqueta} type="button" className={`sb-program ${i ? 'next' : ''}`} disabled={!p} onClick={() => open(fichaPrograma(p))}>
    <Artwork kind={arte} /><span><small>{etiqueta}</small><strong>{p ? p.nombre : now ? (i ? 'Sin próximo bloque' : 'Sin programa al aire') : 'Consultando parrilla…'}</strong><span className="block text-[.84em]">{p ? [`${p.hora_inicio}–${p.hora_fin}`, p.descripcion?.trim()].filter(Boolean).join(' · ') : '\u00a0'}</span></span>
  </button>)}</div>;
}