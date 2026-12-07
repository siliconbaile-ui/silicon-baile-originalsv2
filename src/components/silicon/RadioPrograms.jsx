import Artwork from '@/components/silicon/Artwork';
import useChileNow from '@/hooks/use-chile-now';
import { fichaPrograma, programaEn, siguientePrograma } from '@/lib/radio-constantes';
import { useSilicon } from '@/lib/silicon-session';

export default function RadioPrograms({ programas }) {
  const { open } = useSilicon();
  const now = useChileNow();
  const tarjetas = [[now && programaEn(programas, now.minuto), 'Ahora según la parrilla', 'agro'], [now && siguientePrograma(programas, now.minuto), 'A continuación', 'latam']];
  return <div className="sb-programs">{tarjetas.map(([p, etiqueta, arte], i) => <button key={etiqueta} type="button" className={`sb-program ${i ? 'next' : ''}`} disabled={!p} onClick={() => open(fichaPrograma(p))}>
    <Artwork kind={arte} /><span><small>{etiqueta}</small><strong>{p ? p.nombre : now ? 'Sin programa publicado' : 'Hora de Chile…'}</strong><span className="block text-[.84em]">{p ? `${p.hora_inicio}–${p.hora_fin} · ${p.descripcion || ''}` : '\u00a0'}</span></span>
  </button>)}</div>;
}