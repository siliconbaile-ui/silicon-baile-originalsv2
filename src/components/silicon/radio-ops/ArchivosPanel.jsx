import OpsForbidden from '@/components/silicon/radio-ops/OpsForbidden';
import ArchivoImport from '@/components/silicon/radio-ops/ArchivoImport';
import ArchivoRow from '@/components/silicon/radio-ops/ArchivoRow';
import MusicaImport from '@/components/silicon/radio-ops/MusicaImport';

export default function ArchivosPanel({ data }) {
  if (data.forbidden) return <OpsForbidden />;
  return <div className="grid gap-5">
    <MusicaImport />
    <ArchivoImport />
    {data.items.length ? <div className="grid gap-3">{data.items.map(a => <ArchivoRow key={`${a.id}-${a.updated_date}`} archivo={a} />)}</div>
      : <p className="sb-empty">No hay originales importados. Importa el primer archivo autorizado, verifica sus derechos y reprodúcelo para registrar la prueba.</p>}
  </div>;
}