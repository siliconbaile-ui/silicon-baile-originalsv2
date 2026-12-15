import {useState} from 'react';
import {ArrowUp, Disc3, FolderOpen, Plus, X, Play, Pause, SkipForward} from 'lucide-react';
import {useAudio} from '@/lib/audio-engine';
import {pistasLocales, unirPistas} from '@/lib/dj-auto';
import './cola-dj.css';

export default function ColaDj({catalogo,banco,entregar,bailar}){
  const {seleccionDj:lista,elegirDj:set,dj,pararDj,step,toggle,irDj,repetirDj,current,time,status}=useAudio();
  const [busqueda,buscar]=useState('');
  const coincide=dj && dj.lista===lista;
  const disponibles=unirPistas(banco.data||[],catalogo);
  const visibles=disponibles.filter(p=>p.titulo.toLowerCase().includes(busqueda.trim().toLowerCase()));
  const agregar=p=>set(prev=>unirPistas(prev,p));
  function arriba(i){
    const nueva=lista.slice();
    nueva.splice(i-1,0,...nueva.splice(i,1));
    set(nueva);
  }
  const continuar=current?.kind==='archivo' && !current.revision && !dj && catalogo.find(p=>p.id===current.id);
  const tocando=status==='playing'||status==='loading';
  const siguiente=dj && dj.lista[dj.indice+1] || (dj?.bucle?dj.lista[0]:null);
  return <section className="sb-set" aria-label="Lista de DJ Astroturista">
    <header><Disc3/><div><strong>{dj?current.titulo:'Arma tu sesión'}</strong>
      <small>{dj?(status==='error'?'No se pudo abrir la pista. Prueba la siguiente.':(dj.cruce?'Fundiendo':'Sigue')+' · '+(siguiente?.titulo||'Fin de la lista')):'Combina música y pódcast. El DJ cruza los últimos segundos de cada pista.'}</small></div>
      {dj && <><button aria-label={tocando?'Pausar mezcla':'Reanudar mezcla'} onClick={toggle}>{tocando?<Pause/>:<Play/>}</button>
      <button aria-label="Saltar en la mezcla" onClick={()=>step(1)}><SkipForward/></button></>}
    </header>
    <div className="sb-set-grid">
      <div><strong>Biblioteca</strong>
        <input type="search" value={busqueda} onChange={e=>buscar(e.target.value)} aria-label="Buscar en la biblioteca" placeholder="Buscar música o pódcast"/>
        <div className="sb-set-list">
          {banco.isFetching && <small>Buscando música privada…</small>}
          {banco.isError && <button onClick={()=>banco.refetch()}>Reintentar banco privado</button>}
          {visibles.map(p=><button key={p.id} disabled={lista.some(x=>x.id===p.id)} onClick={()=>agregar([p])}>
            <Plus/><span>{p.titulo}<small>{p.privada?'Banco DJ · Solo ensayo':'Catálogo'}</small></span></button>)}
          {!visibles.length && <small>Sin coincidencias. También puedes usar archivos de tu equipo.</small>}
        </div>
        <label><FolderOpen/> Añadir archivos<input aria-label="Añadir archivos a la lista" type="file" multiple accept="audio/*,.opus,.flac,.m4a,.wav,.mp3" onChange={e=>{agregar(pistasLocales(e.target.files));e.target.value='';}}/></label>
      </div>
      <div><strong>Tu selección · {lista.length}</strong>
        <div className="sb-set-list">
          {!lista.length && <small>Elige las pistas en el orden que quieras. Puedes moverlas antes de comenzar.</small>}
          {lista.map((p,i)=><div key={p.id} className="sb-set-track" data-current={!!coincide && dj.indice===i}>
            <button aria-label={'Reproducir desde '+p.titulo} onClick={()=>coincide?irDj(i):entregar(lista,i)}><b>{String(i+1).padStart(2,'0')}</b><span>{p.titulo}</span></button>
            <button disabled={!i} aria-label={'Subir '+p.titulo} onClick={()=>arriba(i)}><ArrowUp/></button>
            <button aria-label={'Quitar '+p.titulo} onClick={()=>set(lista.filter(t=>t!==p))}><X/></button>
          </div>)}
        </div>
        {!!banco.data?.length && <button onClick={()=>agregar(banco.data)}>Añadir todo el banco DJ</button>}
        {continuar && <button onClick={()=>entregar(unirPistas([continuar],lista),0,time)}>Continuar el audio actual y luego mezclar</button>}
      </div>
    </div>
    <footer>
      {dj && <><button onClick={repetirDj} aria-pressed={dj.bucle}>{dj.bucle?'En bucle':'Una vuelta'}</button><button onClick={pararDj}>Detener sesión</button></>}
      {(!coincide||!bailar) && <button className="sbo-primary" disabled={!lista.length} onClick={()=>entregar(lista,0,0,!!bailar)}>{dj?'Aplicar selección':'Mezclar con DJ Astroturista'}{bailar?' e ir a pista':''}</button>}
      {dj && bailar && <button className="sbo-primary" onClick={bailar}>Volver a bailar</button>}
    </footer>
    <small>Sesión privada en esta pestaña. Sigue al salir de la consola y termina al recargar. Tus archivos se quedan en el equipo.</small>
  </section>;
}
