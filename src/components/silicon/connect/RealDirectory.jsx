import { Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ShieldCheck } from 'lucide-react';
import { listDirectorio } from '@/lib/conexiones.functions';
import { listCapitulosPublicados } from '@/lib/podcast.functions';
import { vistaDirectorio } from '@/lib/directorio-vista';
import useMiRed from '@/hooks/use-mi-red';
import DirectoryFilters from '@/components/silicon/DirectoryFilters';
import RealCompanyCard from '@/components/silicon/connect/RealCompanyCard';

export default function RealDirectory({ search, change }) {
  const [cantidad, ajustar] = useState(3);
  useEffect(()=>{
    const medir=()=>{
      const columnas=innerWidth>=1200?3:innerWidth>=740?2:1;
      ajustar(columnas*(innerHeight>=890?2:1));
    };
    medir();
    window.addEventListener('resize',medir);
    return ()=>window.removeEventListener('resize',medir);
  },[]);
  const load = useServerFn(listDirectorio);
  const query = useQuery({ queryKey: ['directorio-real'], queryFn: () => load() });
  const red = useMiRed();
  const loadCaps = useServerFn(listCapitulosPublicados);
  const caps = useQuery({ queryKey: ['capitulos-publicados'], queryFn: () => loadCaps() });
  const fichas = query.data ?? [];
  const { opciones, items, total, paginas, pagina } = vistaDirectorio(fichas, search,cantidad);
  const limpiar = () => change({ pais: '', sector: '', etapa: '', q: '', interes: '', pagina: undefined });

  return <section className="sb-verificadas mt-4 grid gap-3" aria-labelledby="dir-real">
    <h2 id="dir-real" className="sb-h3 flex items-center gap-2">
      <ShieldCheck className="h-5 w-5 text-mint" aria-hidden="true" />Startups verificadas
    </h2>
    {query.isPending ? <p className="sb-note" role="status">Cargando el directorio…</p>
      : query.isError ? <div className="sb-empty" role="alert">
        <p>No pudimos cargar el directorio.</p>
        <button type="button" className="sb-small-btn mt-3" onClick={() => query.refetch()}>Reintentar</button>
      </div> : !fichas.length ? <div className="sb-empty">
        <p>Aún no hay startups aprobadas en el directorio.</p>
        <Link to="/mi-startup-passport" className="sb-small-btn mt-3">Crear mi Passport</Link>
      </div> : <>
        <DirectoryFilters search={search} change={fields => change({ ...fields, pagina: undefined })} opciones={opciones} />
        <div className="sb-dir-resultados">
          <p className="sb-note" role="status">{total} {total === 1 ? 'ficha aprobada' : 'fichas aprobadas'}</p>
          {paginas > 1 && <nav aria-label="Páginas del directorio">
            <button type="button" className="sb-small-btn" disabled={pagina===1} onClick={()=>change({pagina:pagina-1})}>Anterior</button>
            <span aria-live="polite">{pagina} / {paginas}</span>
            <button type="button" className="sb-small-btn" disabled={pagina===paginas} onClick={()=>change({pagina:pagina+1})}>Siguiente</button>
          </nav>}
        </div>
        {items.length ? <ul className="grid gap-3 min-[740px]:grid-cols-2 min-[1200px]:grid-cols-3" aria-label="Fichas aprobadas">
          {items.map(f => <RealCompanyCard key={f.id} ficha={f} red={red} capitulo={caps.data?.find(c => c.ficha_id === f.id)} />)}
        </ul> : <div className="sb-empty">
          <p>Ninguna ficha aprobada coincide con los filtros.</p>
          <button type="button" className="sb-small-btn mt-3" onClick={limpiar}>Limpiar filtros</button>
        </div>}
      </>}
  </section>;
}
